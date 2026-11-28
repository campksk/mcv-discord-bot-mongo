import { TextChannel } from 'discord.js';
import { AssignmentDashboardModel, IAssignmentDashboard } from '../database/models';
import { ActiveAssignment } from '../scraper/getActiveAssignments';
import { fetchAllActiveAssignments, formatAssignmentsActive } from './formatAssignmentsActive';
import { client } from '../server';

// ผลล่าสุดที่ดึงจาก MCV — ใช้ render dashboard ของเซิร์ฟเวอร์เดียวหลัง mute/unmute
// โดยไม่ต้องยิง request ไป MCV (กันคนสแปมคำสั่งจนบัญชี/คุกกี้ของบอทโดน rate limit)
let lastActiveAssignments: ActiveAssignment[] | undefined;

async function editDashboard(board: IAssignmentDashboard, allAssignments: ActiveAssignment[]) {
    try {
        const newText = await formatAssignmentsActive(board.guildID, allAssignments);
        const updatedText = newText + `\n*(Last updated: <t:${Math.floor(Date.now() / 1000)}:R>)*`;

        const channel = await client.channels.fetch(board.channelID) as TextChannel;
        if (!channel) return;

        const msg = await channel.messages.fetch(board.messageID);
        if (msg) {
            await msg.edit(updatedText);
        }
    } catch (err) {
        console.error(`Could not find the original message in guild ${board.guildID} (it might have been deleted)`);
    }
}

/** รอบปกติ (เรียกจาก updateAll): ดึงจาก MCV 1 ครั้ง แล้วอัปเดต dashboard ทุกเซิร์ฟเวอร์ */
export async function refreshAssignmentsActive() {
    try {
        const dashboards = await AssignmentDashboardModel.find();
        if (dashboards.length === 0) return;

        const allAssignments = await fetchAllActiveAssignments();
        lastActiveAssignments = allAssignments;

        for (const board of dashboards) {
            await editDashboard(board, allAssignments);
        }
    } catch (err) {
        console.error("Error refreshing active assignments:", err);
    }
}

/**
 * อัปเดต dashboard ของเซิร์ฟเวอร์เดียวจากข้อมูลที่ดึงไว้ล่าสุด (ไม่เรียก MCV)
 * ถ้ายังไม่เคยดึงข้อมูลเลย จะไม่ทำอะไร — รอบอัปเดตถัดไปจะจัดการเอง
 */
export async function refreshDashboardOfGuild(guildID: string) {
    try {
        if (lastActiveAssignments === undefined) return;
        const board = await AssignmentDashboardModel.findOne({ guildID });
        if (board) await editDashboard(board, lastActiveAssignments);
    } catch (err) {
        console.error("Error refreshing dashboard of guild", guildID, err);
    }
}
