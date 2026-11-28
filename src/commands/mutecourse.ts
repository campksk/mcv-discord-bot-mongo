import {
  ApplicationCommandOptionType,
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
} from 'discord.js'
import db, { NotificationChannel } from '../database/database'
import { courseAutocomplete } from '../utils/courseAutocomplete'
import { refreshAssignmentsActive } from '../utils/refreshAssignmentsActive'

export default {
  name: 'mutecourse',
  description: 'Stop notifications (and dashboard entries) for a course in this server',
  options: [
    {
      type: ApplicationCommandOptionType.String,
      name: 'course',
      description: 'Course to mute (start typing the name or course ID)',
      required: true,
      autocomplete: true,
    },
  ],
  autocomplete: (interaction: AutocompleteInteraction<CacheType>) =>
    courseAutocomplete(interaction, 'unmuted'),
  callback: async (
    interaction: ChatInputCommandInteraction<CacheType>,
    calledChannel: NotificationChannel
  ) => {
    const mcvID = Number(interaction.options.getString('course', true))
    const course = Number.isInteger(mcvID) ? await db.getCourse(mcvID) : null
    if (course == null) {
      await interaction.editReply('❌ Course not found — pick one from the suggestion list.')
      return
    }

    const added = await db.muteCourse(calledChannel.guildID, mcvID)
    if (!added) {
      await interaction.editReply(`**${course.title}** is already muted in this server.`)
      return
    }

    await interaction.editReply(
      `🔕 Muted **${course.title}** (${course.year}/${course.semester}).\nTo undo: /unmutecourse`
    )
    // อัปเดต dashboard ให้ตัดวิชานี้ออกทันที
    refreshAssignmentsActive().catch(console.error)
  },
}
