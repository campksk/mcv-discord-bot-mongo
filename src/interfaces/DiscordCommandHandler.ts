import {
  APIApplicationCommandOption,
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
} from 'discord.js'
import { NotificationChannel } from '../database/database'

export default interface DiscordCommandHandler {
  [name: string]: {
    description: string
    options?: APIApplicationCommandOption[]
    callback: (
      interaction: ChatInputCommandInteraction<CacheType>,
      calledChannel: NotificationChannel
    ) => Promise<unknown>
    autocomplete?: (interaction: AutocompleteInteraction<CacheType>) => Promise<unknown>
  }
}
