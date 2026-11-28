import db from '../database/database';
import { ActiveAssignment, getActiveAssignments } from '../scraper/getActiveAssignments';

/** ดึงงาน active ทั้งหมดจาก MCV (เรียกครั้งเดียวแล้วนำไป format ให้หลายเซิร์ฟเวอร์ได้) */
export async function fetchAllActiveAssignments(): Promise<ActiveAssignment[]> {
    const courses = await db.getAllCourses();
    const coursesCache: Record<string, string> = {};
    courses.forEach(c => { coursesCache[c.mcvID] = c.title; });
    return getActiveAssignments(coursesCache);
}

/**
 * @param guildID  ถ้าระบุ จะตัดวิชาที่เซิร์ฟเวอร์นี้ mute ไว้ออก
 * @param allAssignments  ผลจาก fetchAllActiveAssignments() ถ้ามีอยู่แล้ว (ไม่ต้อง fetch ซ้ำ)
 */
export async function formatAssignmentsActive(
    guildID?: string,
    allAssignments?: ActiveAssignment[]
): Promise<string> {
    const all = allAssignments ?? await fetchAllActiveAssignments();
    const muted = guildID ? await db.getMutedCourseIDs(guildID) : new Set<number>();
    const assignments = all.filter(a => !muted.has(Number(a.courseCid)));

    if (assignments.length === 0) {
        return '🎉 No pending assignments! (Based on Active Panel)';
    }

    const groupedAssignments: Record<string, typeof assignments> = {};
    assignments.forEach(hw => {
        if (!groupedAssignments[hw.courseTitle]) groupedAssignments[hw.courseTitle] = [];
        groupedAssignments[hw.courseTitle].push(hw);
    });

    let text = '📋 **Active Assignments**\n\n';

    for (const [courseName, hws] of Object.entries(groupedAssignments)) {
        text += `📘 **${courseName}**\n`;
        hws.forEach((hw, index) => {
            const dueDate = hw.dueDate || '-';
            text += `> 📝 [**${hw.homeworkTitle}**](${hw.link})\n`;
            text += `> ⏳ Time left: ${dueDate}\n`;

            // แทรกบรรทัดว่าง (>) เพื่อไม่ให้แต่ละงานอยู่ติดกันเกินไป
            if (index < hws.length - 1) {
                text += `> \n`;
            }
        });
        text += '\n';
    }

    if (text.length > 2000) text = text.substring(0, 1995) + '...';
    
    return text;
}