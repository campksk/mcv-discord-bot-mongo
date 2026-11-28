import {
  ASSIGNMENT_MESSAGE_PATTERN,
  COURSE_MESSAGE_PATTERN,
  MAX_DISCORD_MESSAGE_SIZE,
  NEW_ASSIGNMENTS_MESSAGE,
  NEW_ASSIGNMENTS_MESSAGE_SIZE,
} from '@/config/config'
import db, { Assignment, Course } from '../database/database'
import updateAssignmentsOfCourse from './updateAssignmentsOfCourse'
import updateCourses from './updateCourses'
import MutableWrapper from '@/utils/MutableWrapper'
import { format } from 'util'

// นำเข้าฟังก์ชันรีเฟรชตาราง
import { refreshAssignmentsActive } from '../utils/refreshAssignmentsActive'

export interface UpdateResult {
  mcvIdToCourse: Map<number, Course>
  mcvIdToNewAssignments: Map<number, Assignment[]>
}

/**
 * ดึงงานใหม่จากทุกวิชา (ยังไม่แยกเซิร์ฟเวอร์ / ยังไม่กรองวิชาที่ mute)
 * การกรองและสร้างข้อความทำใน buildMessages() แยกตามแต่ละเซิร์ฟเวอร์
 */
export async function updateAll(): Promise<UpdateResult> {
  await updateCourses()
  const coursesList = await db.getAllCourses()

  const mcvIdToCourse: Map<number, Course> = new Map()
  for (const course of coursesList) {
    mcvIdToCourse.set(course.mcvID, course)
  }

  const mcvIdToNewAssignments: Map<number, Assignment[]> = new Map()
  for (const course of coursesList) {
    const newAssignments = await updateAssignmentsOfCourse(course.mcvID)
    if (newAssignments == undefined || newAssignments.size === 0) continue

    for (const [mcvId, assignments] of newAssignments) {
      if (assignments.length === 0) continue
      if (!mcvIdToNewAssignments.has(mcvId)) {
        mcvIdToNewAssignments.set(mcvId, assignments)
      } else {
        mcvIdToNewAssignments.get(mcvId)!.push(...assignments)
      }
    }
  }

  console.log('[updateAll] Refreshing assignments active dashboard...')
  await refreshAssignmentsActive().catch((e) =>
    console.error('[updateAll] Error refreshing dashboard:', e)
  )

  return { mcvIdToCourse, mcvIdToNewAssignments }
}

/**
 * สร้างข้อความแจ้งเตือนสำหรับเซิร์ฟเวอร์หนึ่ง โดยข้ามวิชาที่อยู่ใน mutedCourseIDs
 * @returns [] ถ้าไม่เหลืองานให้แจ้งเตือนหลังกรอง
 */
export function buildMessages(
  { mcvIdToCourse, mcvIdToNewAssignments }: UpdateResult,
  mutedCourseIDs: ReadonlySet<number> = new Set()
): string[] {
  const entries = [...mcvIdToNewAssignments.entries()].filter(
    ([mcvId]) => !mutedCourseIDs.has(mcvId)
  )
  if (entries.length === 0) return []

  const messages: string[] = []
  const currentMessage = new MutableWrapper(NEW_ASSIGNMENTS_MESSAGE)
  const currentMessageSize = new MutableWrapper(NEW_ASSIGNMENTS_MESSAGE_SIZE)

  for (const [mcvId, assignments] of entries) {
    const course = mcvIdToCourse.get(mcvId)!
    const newCourseLine = format(
      COURSE_MESSAGE_PATTERN,
      course.title,
      course.year,
      course.semester
    )

    if (
      currentMessageSize.value + [...newCourseLine].length >
      MAX_DISCORD_MESSAGE_SIZE
    ) {
      pushAndReinitialize(messages, currentMessage, currentMessageSize)
    }

    for (const assignment of assignments) {
      const newAssignmentLine = format(
        ASSIGNMENT_MESSAGE_PATTERN,
        assignment.assignmentName === '' ? '(Nameless)' : assignment.assignmentName,
        mcvId,
        assignment.assignmentID
      )
      const newAssignmentLineSize = [...newAssignmentLine].length
      const isFirstAssignment = assignments[0] === assignment

      if (
        currentMessageSize.value + newAssignmentLineSize >
        MAX_DISCORD_MESSAGE_SIZE
      ) {
        pushAndReinitialize(messages, currentMessage, currentMessageSize)
        currentMessage.value += newCourseLine
        currentMessageSize.value += [...newCourseLine].length
      } else if (isFirstAssignment) {
        currentMessage.value += newCourseLine
        currentMessageSize.value += [...newCourseLine].length
      }

      currentMessage.value += newAssignmentLine
      currentMessageSize.value += newAssignmentLineSize
    }
  }

  messages.push(currentMessage.value)
  return messages
}

function pushAndReinitialize(
  messages: string[],
  currentMessage: MutableWrapper<string>,
  currentMessageSize: MutableWrapper<number>
) {
  messages.push(currentMessage.value)
  currentMessage.value = NEW_ASSIGNMENTS_MESSAGE
  currentMessageSize.value = NEW_ASSIGNMENTS_MESSAGE_SIZE
}
