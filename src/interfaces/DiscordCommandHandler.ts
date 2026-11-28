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
    /** สิทธิ์ที่ผู้ใช้ต้องมีในเซิร์ฟเวอร์ (bitfield) — ตรวจทั้งฝั่ง Discord UI และตอนรันจริง */
    requiredPermissions?: bigint
    callback: (
      interaction: ChatInputCommandInteraction<CacheType>,
      calledChannel: NotificationChannel
    ) => Promise<unknown>
    autocomplete?: (interaction: AutocompleteInteraction<CacheType>) => Promise<unknown>
  }
}
