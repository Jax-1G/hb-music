// Vercel Serverless: GET /api/hb?name=歌名  -> 黄白助手要的 JSON
// 环境变量 NETEASE_COOKIE: 扫码登录后拿到的 cookie, 例如 MUSIC_U=xxx; __csrf=xxx
// 不填也能用, 但付费歌只能拿试听.
// 注意: realIP 必须传, 不传网易云拿链接的接口会直接返回空链接(本地实测:
// 直调 song_url_v1 不带 realIP 返回 code 404 / url 为空, 带上 127.0.0.1 才返回 code 200)。
const api = require('@neteasecloudmusicapienhanced/api');
module.exports = async (req, res) => {
  const name = (req.query.name || '').trim();
  if (!name) return res.status(200).json({ code: 400, msg: '请在 name= 后面填歌名' });
  const cookie = process.env.NETEASE_COOKIE || '';
  const proxy = process.env.NCM_PROXY || '';
  const realIP = '127.0.0.1';
  try {
    const s = await api.cloudsearch({ keywords: name, type: 1, limit: 1, cookie, proxy, realIP });
    const song = s.body?.result?.songs?.[0];
    if (!song) return res.status(200).json({ code: 404, msg: '没有找到这首歌' });
    const id = song.id;
    const [detail, urlData, lyricData] = await Promise.all([
      api.song_detail({ ids: String(id), cookie, proxy, realIP }).catch(() => null),
      api.song_url_v1({ id: String(id), level: 'standard', cookie, proxy, realIP }).catch(() => null),
      api.lyric({ id, cookie, proxy, realIP }).catch(() => null),
    ]);
    const dSong = detail?.body?.songs?.[0] || song;
    const musicUrl = urlData?.body?.data?.[0]?.url || '';
    if (!musicUrl) return res.status(200).json({ code: 403, msg: '这首歌当前账号拿不到播放链接' });
    res.status(200).json({
      code: 200,
      title: dSong.name || song.name,
      singer: (dSong.ar || song.ar || []).map(a => a.name).join(' / '),
      cover: dSong.al?.picUrl || song.al?.picUrl || '',
      link: `https://music.163.com/song?id=${id}`,
      music_url: musicUrl,
      lyric: lyricData?.body?.lrc?.lyric || '',
    });
  } catch (e) {
    res.status(200).json({ code: 500, msg: '接口出错: ' + e.message });
  }
};
