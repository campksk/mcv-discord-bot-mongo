import {
  ApplicationCommandOptionType,
  PermissionFlagsBits,
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
} from 'discord.js'
import db, { NotificationChannel } from '../database/database'
import { courseAutocomplete } from '../utils/courseAutocomplete'
import { refreshDashboardOfGuild } from '../utils/refreshAssignmentsActive'

export default {
  name: 'unmutecourse',
  description: 'Resume notifications for a course you previously muted',
  requiredPermissions: PermissionFlagsBits.ManageGuild,
  options: [
    {
      type: ApplicationCommandOptionType.String,
      name: 'course',
      description: 'Muted course to resume',
      required: true,
      autocomplete: true,
    },
  ],
  autocomplete: (interaction: AutocompleteInteraction<CacheType>) =>
    courseAutocomplete(interaction, 'muted'),
  callback: async (
    interaction: ChatInputCommandInteraction<CacheType>,
    calledChannel: NotificationChannel
  ) => {
    const mcvID = Number(interaction.options.getString('course', true))
    const course = Number.isInteger(mcvID) ? await db.getCourse(mcvID) : null
    const removed = Number.isInteger(mcvID)
      ? await db.unmuteCourse(calledChannel.guildID, mcvID)
      : false

    if (!removed) {
      await interaction.editReply('❌ That course is not muted in this server.')
      return
    }
    await interaction.editReply(`🔔 Resumed notifications for **${course?.title ?? mcvID}**.`)
    refreshDashboardOfGuild(calledChannel.guildID).catch(console.error)
  },
}
