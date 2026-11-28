import { CacheType, ChatInputCommandInteraction } from 'discord.js'
import db, { NotificationChannel } from '../database/database'

export default {
  name: 'listmutedcourses',
  description: 'Show courses muted in this server',
  callback: async (
    interaction: ChatInputCommandInteraction<CacheType>,
    calledChannel: NotificationChannel
  ) => {
    const mutedIDs = await db.getMutedCourseIDs(calledChannel.guildID)
    if (mutedIDs.size === 0) {
      await interaction.editReply('No muted courses. Use /mutecourse to add one.')
      return
    }
    const courses = (await db.getAllCourses()).filter((c) => mutedIDs.has(c.mcvID))
    const list = courses
      .map((c) => `- ${c.courseID} ${c.title} (${c.year}/${c.semester})`)
      .join('\n')
    await interaction.editReply(`🔕 Muted courses:\n${list}`.slice(0, 1900))
  },
}
