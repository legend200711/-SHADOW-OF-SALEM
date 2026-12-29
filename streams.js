/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — streams.js
   Turns Twitch, YouTube and Kick links into embeds.

   Only { platform, kind, id } is stored. The player address is
   always built here from a checked id, so a stored document can
   never point the TV at another site.
═══════════════════════════════════════════════════════════ */

export const PLATFORM_NAMES = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' };

// platform → kind → valid id
const ID_RULES = {
  twitch:  { channel: /^[a-z0-9_]{2,25}$/, video: /^\d{1,15}$/, clip: /^[\w-]{4,120}$/ },
  youtube: { channel: /^UC[\w-]{22}$/, video: /^[\w-]{11}$/ },
  kick:    { channel: /^[a-z0-9_-]{2,30}$/ },
};

const TWITCH_PAGES = ['directory', 'videos', 'settings', 'downloads', 'jobs', 'p', 'search', 'subscriptions', 'wallet'];

export function isValidEmbed(e) {
  return !!e && Object.hasOwn(ID_RULES, e.platform) && Object.hasOwn(ID_RULES[e.platform], e.kind)
    && ID_RULES[e.platform][e.kind].test(e.id);
}

/** Returns { embed } or { error }. */
export function parseStreamLink(text) {
  let url;
  try { url = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : 'https://' + text.trim()); }
  catch (_) { return { error: 'That does not look like a link.' }; }

  const host  = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let embed = null;

  if (host === 'twitch.tv') {
    if (parts[0] === 'videos')     embed = { platform: 'twitch', kind: 'video', id: parts[1] };
    else if (parts[1] === 'clip')  embed = { platform: 'twitch', kind: 'clip',  id: parts[2] };
    else if (parts[0] && !TWITCH_PAGES.includes(parts[0].toLowerCase()))
      embed = { platform: 'twitch', kind: 'channel', id: parts[0].toLowerCase() };
  } else if (host === 'clips.twitch.tv') {
    embed = { platform: 'twitch', kind: 'clip', id: parts[0] };
  } else if (host === 'youtu.be') {
    embed = { platform: 'youtube', kind: 'video', id: parts[0] };
  } else if (host === 'youtube.com' || host === 'music.youtube.com') {
    if (parts[0] === 'watch')        embed = { platform: 'youtube', kind: 'video',   id: url.searchParams.get('v') };
    else if (parts[0] === 'channel') embed = { platform: 'youtube', kind: 'channel', id: parts[1] };
    else if (['live', 'shorts', 'embed'].includes(parts[0])) embed = { platform: 'youtube', kind: 'video', id: parts[1] };
    else if (parts[0]?.startsWith('@'))
      return { error: 'YouTube @names cannot be played here. Paste the link of the live video itself.' };
  } else if (host === 'kick.com') {
    if (parts.length > 1) return { error: 'Kick only allows live channels here, for example kick.com/yourname.' };
    if (parts[0]) embed = { platform: 'kick', kind: 'channel', id: parts[0].toLowerCase() };
  } else {
    return { error: 'Use a Twitch, YouTube or Kick link.' };
  }
  return isValidEmbed(embed) ? { embed } : { error: 'That link does not point to a channel or video.' };
}

export function embedUrl(e) {
  if (!isValidEmbed(e)) return null;
  const parent = encodeURIComponent(location.hostname); // Twitch requires the embedding site's name
  switch (e.platform + ':' + e.kind) {
    case 'twitch:channel':  return `https://player.twitch.tv/?channel=${e.id}&parent=${parent}&autoplay=true`;
    case 'twitch:video':    return `https://player.twitch.tv/?video=${e.id}&parent=${parent}&autoplay=true`;
    case 'twitch:clip':     return `https://clips.twitch.tv/embed?clip=${e.id}&parent=${parent}&autoplay=true`;
    case 'youtube:video':   return `https://www.youtube-nocookie.com/embed/${e.id}?autoplay=1&playsinline=1&rel=0`;
    case 'youtube:channel': return `https://www.youtube.com/embed/live_stream?channel=${e.id}&autoplay=1&playsinline=1`;
    case 'kick:channel':    return `https://player.kick.com/${e.id}?autoplay=true`;
  }
  return null;
}

// Streamers switch ON AIR themselves. If they forget to switch it off,
// it lapses, so the TV does not keep showing "live" for days.
const ON_AIR_MS = 12 * 3600 * 1000;

export function isOnAir(c) {
  return c.type === 'live' && c.isLive === true && isValidEmbed(c.embed)
    && Date.now() - (Number(c.liveAt) || 0) < ON_AIR_MS;
}

/** A recorded video: an upload, a video link, or a finished YouTube broadcast. */
export function isReplay(c) {
  return c.type === 'video' || (c.type === 'live' && c.embed?.kind !== 'channel' && !isOnAir(c));
}

/** Can the TV show it? */
export function isWatchable(c) {
  if (c.type !== 'video' && c.type !== 'live') return false;
  return isValidEmbed(c.embed) || (c.type === 'video' && !!c.mediaUrl);
}
