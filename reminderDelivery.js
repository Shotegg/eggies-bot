function getOccurrenceToNotify(event, nowMs, offset = event.remindMinutesBefore ?? 60) {
  const baseMs = Date.parse(event.nextAt);
  if (!baseMs || Number.isNaN(baseMs)) return null;
  const remindMinutes = offset;
  const firstRemindMs = baseMs - remindMinutes * 60000;
  if (nowMs < firstRemindMs) return null;
  const repeatMs = Number(event.repeatHours || 0) * 3600000;
  const cycles = repeatMs > 0 ? Math.floor((nowMs - firstRemindMs) / repeatMs) : 0;
  const occurrenceMs = baseMs + cycles * (repeatMs > 0 ? repeatMs : 0);
  if (nowMs >= occurrenceMs) return null;
  return { occurrenceMs, remindMinutesBefore: remindMinutes };
}

// Record each successful Discord message separately, so failed chunks can retry.
async function deliverReminders({ client, events, reminders, channelId, getOccurrence, chunkUserIds, buildActionRow, markNotified, now = Date.now(), logger = console }) {
  const batches = new Map();
  const eventMap = new Map(events.map((event) => [event.key, event]));
  for (const reminder of reminders) {
    if (reminder.active === false) continue;
    const event = eventMap.get(reminder.eventKey);
    if (!event) continue;
    const offset = reminder.remindMinutesBefore ?? event.remindMinutesBefore ?? 60;
    for (const kind of (offset === 1 ? ['both'] : ['regular', 'oneMinute'])) {
      const minutes = kind === 'oneMinute' ? 1 : offset;
      const notify = getOccurrence(event, now, minutes);
      if (!notify) continue;
      const regularSent = reminder.lastNotifiedOccurrenceMs === notify.occurrenceMs;
      const oneMinuteSent = reminder.lastOneMinuteNotifiedOccurrenceMs === notify.occurrenceMs;
      if ((kind === 'regular' && regularSent) || (kind === 'oneMinute' && oneMinuteSent) || (kind === 'both' && (regularSent || oneMinuteSent))) continue;
      const key = JSON.stringify([event.key, notify.occurrenceMs, notify.remindMinutesBefore, kind]);
      if (!batches.has(key)) batches.set(key, { event, notify, kind, reminders: [] });
      batches.get(key).reminders.push(reminder);
    }
  }

  for (const { event, notify, kind, reminders: pending } of batches.values()) {
    let channel;
    try {
      channel = await client.channels.fetch(channelId);
      if (!channel || !channel.isTextBased()) throw new Error('Reminder channel is not a text channel.');
    } catch (error) {
      logger.error('Failed to fetch reminder channel:', error);
      continue;
    }
    const suffix = ` **${event.title}** in ${notify.remindMinutesBefore} ${notify.remindMinutesBefore === 1 ? 'minute' : 'minutes'}`;
    const chunks = chunkUserIds([...new Set(pending.map((reminder) => reminder.userId))], suffix);
    for (const userIds of chunks) {
      try {
        await channel.send({
          content: `${userIds.map((id) => `<@${id}>`).join(' ')}${suffix}`,
          allowedMentions: { users: userIds },
          components: [buildActionRow(event.key)]
        });
        await markNotified(event.key, userIds, notify.occurrenceMs, kind);
        const sentIds = new Set(userIds);
        for (const reminder of pending) {
          if (sentIds.has(reminder.userId)) {
            if (kind !== 'oneMinute') reminder.lastNotifiedOccurrenceMs = notify.occurrenceMs;
            if (kind !== 'regular') reminder.lastOneMinuteNotifiedOccurrenceMs = notify.occurrenceMs;
          }
        }
      } catch (error) {
        logger.error('Failed to send or record reminder chunk:', error);
      }
    }
  }
}

module.exports = { deliverReminders, getOccurrenceToNotify };
