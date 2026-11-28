import { ChannelType, DiscordAPIError, NewsChannel, TextChannel } from 'discord.js'
import db from '../database/database'
import { buildMessages, updateAll, UpdateResult } from '../scraper/updateAll'
import { adminDM, client } from '../server'
import retryOnRateLimit from './retryOnRateLimit'

/**
 * Update assignments and send messages to all notification channels.
 * Returns true  → nothing was sent (no new assignments, or all muted)
 * Returns false → new assignments were found & sent
 * Returns undefined → an error occurred
 */
export default async function updateHandler(): Promise<boolean | undefined> {
  let result: UpdateResult
  try {
    result = await updateAll()
  } catch (e) {
    console.trace(e)
    return undefined
  }

  if (result.mcvIdToNewAssignments.size === 0) return true

  const channels = await db.getAllChannels()
  let sentAny = false
  for (const notificationChannel of channels) {
    // กรองวิชาที่เซิร์ฟเวอร์นี้ mute ไว้ — แต่ละเซิร์ฟเวอร์ได้ข้อความไม่เหมือนกัน
    const muted = await db.getMutedCourseIDs(notificationChannel.guildID)
    const messages = buildMessages(result, muted)
    if (messages.length === 0) continue
    sentAny = true

    for (const message of messages) {
      try {
        const discordChannel = (await client.channels.fetch(
          notificationChannel.channelID
        )) as TextChannel | NewsChannel
        const sentMessage = await discordChannel.send(message)

        // If this is an Announcement channel, publish it so all
        // servers/channels that follow it also receive the message.
        // Crosspost has its own rate limit (10/hour/channel) separate from
        // sending messages, so retry with backoff if we hit it.
        if (discordChannel.type === ChannelType.GuildAnnouncement) {
          await retryOnRateLimit(() => sentMessage.crosspost())
        }
      } catch (err) {
        console.trace(err)
        if (!(err instanceof DiscordAPIError)) {
          adminDM.send(JSON.stringify(err))
        }
      }
    }
  }
  return !sentAny
}
