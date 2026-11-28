import { AutocompleteInteraction, CacheType } from 'discord.js'
import db, { Course } from '../database/database'

const MAX_CHOICES = 25 // Discord limit
const MAX_NAME_LENGTH = 100 // Discord limit

function toChoice(c: Course) {
  const name = `${c.courseID} ${c.title} (${c.year}/${c.semester})`
  return { name: name.slice(0, MAX_NAME_LENGTH), value: c.mcvID.toString() }
}

/**
 * ตอบ autocomplete ของช่อง `course`
 * @param mode 'unmuted' → แสดงวิชาที่ยังไม่ได้ mute (ใช้กับ /mutecourse)
 *             'muted'   → แสดงเฉพาะวิชาที่ mute อยู่ (ใช้กับ /unmutecourse)
 */
export async function courseAutocomplete(
  interaction: AutocompleteInteraction<CacheType>,
  mode: 'muted' | 'unmuted'
): Promise<void> {
  if (interaction.guildId == null) {
    await interaction.respond([])
    return
  }
  const query = interaction.options.getFocused().toLowerCase().trim()

  const [courses, mutedIDs] = await Promise.all([
    db.getAllCourses(),
    db.getMutedCourseIDs(interaction.guildId),
  ])

  const choices = courses
    .filter((c) => (mode === 'muted') === mutedIDs.has(c.mcvID))
    .filter(
      (c) =>
        query === '' ||
        c.title.toLowerCase().includes(query) ||
        c.courseID.toLowerCase().includes(query)
    )
    // เทอมล่าสุดขึ้นก่อน
    .sort((a, b) => b.year - a.year || b.semester - a.semester)
    .slice(0, MAX_CHOICES)
    .map(toChoice)

  await interaction.respond(choices)
}
