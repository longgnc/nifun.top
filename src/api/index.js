// import axios from "axios";
import fetchJsonp from "fetch-jsonp";

/**
 * 音乐播放器
 */

// 获取音乐播放列表
export const getPlayerList = async (server, type, id) => {
  const res = await fetch(
    `${import.meta.env.VITE_SONG_API}?server=${server}&type=${type}&id=${id}`,
    { signal: AbortSignal.timeout(12000) },
  );
  const data = await res.json();

  if (!Array.isArray(data) || !data.length || !data[0]?.url) throw new Error("歌单暂不可用");
  if (data[0].url.startsWith("@")) {
    // eslint-disable-next-line no-unused-vars
    const [handle, jsonpCallback, jsonpCallbackFunction, url] = data[0].url.split("@").slice(1);
    const jsonpData = await fetchJsonp(url).then((res) => res.json());
    const domain = (
      jsonpData.req_0.data.sip.find((i) => !i.startsWith("http://ws")) ||
      jsonpData.req_0.data.sip[0]
    ).replace("http://", "https://");

    return data.map((v, i) => ({
      name: v.name || v.title,
      artist: v.artist || v.author,
      url: domain + jsonpData.req_0.data.midurlinfo[i].purl,
      cover: v.cover || v.pic,
      lrc: v.lrc,
    }));
  } else {
    return data.map((v) => ({
      name: v.name || v.title,
      artist: v.artist || v.author,
      url: v.url,
      cover: v.cover || v.pic,
      lrc: v.lrc,
    }));
  }
};

/**
 * 一言
 */

// 获取一言数据
export const getHitokoto = async () => {
  const res = await fetch("https://v1.hitokoto.cn", { signal: AbortSignal.timeout(8000) });
  return await res.json();
};

/**
 * 天气
 */

async function query(url, ms = 4500) {
  const abort = new AbortController(),
    timer = setTimeout(() => abort.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: abort.signal,
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) throw Error("服务暂不可用");
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
export async function findCities(name) {
  const data = await query(
    "https://geocoding-api.open-meteo.com/v1/search?count=8&language=zh&name=" +
      encodeURIComponent(name),
  );
  return (data.results || []).map((place) => ({ ...place, city: place.name }));
}
function valid(p) {
  return (
    Number.isFinite(p?.latitude) &&
    Math.abs(p.latitude) <= 90 &&
    Number.isFinite(p.longitude) &&
    Math.abs(p.longitude) <= 180
  );
}
async function forecast(p) {
  if (!valid(p)) throw Error("无法确认城市");
  const lat = p.latitude.toFixed(2),
    lon = p.longitude.toFixed(2);
  const [data, location] = await Promise.all([
    query(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        lat +
        "&longitude=" +
        lon +
        "&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m&timezone=auto",
    ),
    p.city && /[\u4e00-\u9fff]/.test(p.city)
      ? null
      : query(
          "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
            lat +
            "&longitude=" +
            lon +
            "&localityLanguage=zh",
          2900,
        ).catch(() => null),
  ]);
  const cur = data.current,
    city = location?.city || location?.locality || p.city;
  if (!city || !Number.isFinite(cur?.temperature_2m)) throw Error("天气不可用");
  return {
    city,
    temperature: Math.round(cur.temperature_2m),
    weather: wmoCodeToText(cur.weather_code),
    winddirection: windDegToText(cur.wind_direction_10m),
    windpower: kmhToBeaufort(cur.wind_speed_10m),
  };
}
// One network lookup for weather and the visit report, independent of device coordinates.
let locationRequest,
  expires = 0;
export function networkLocation() {
  if (!locationRequest || Date.now() > expires) {
    expires = Date.now() + 900000;
    locationRequest = lookupNetwork().catch((err) => {
      locationRequest = null;
      throw err;
    });
  }
  return locationRequest;
}
async function lookupNetwork() {
  const key = import.meta.env.VITE_WEATHER_KEY;
  if (key) {
    const p = await query("https://restapi.amap.com/v3/ip?key=" + key).catch(() => null);
    if (typeof p?.city === "string" && p.city && /^\d{6}$/.test(p.adcode))
      return { city: p.city, adcode: p.adcode };
  }
  const p = await query("https://api.ipbase.com/v1/json/", 3000).catch(() => null);
  if (p?.city && p.latitude != null && p.longitude != null)
    return { city: p.city, latitude: Number(p.latitude), longitude: Number(p.longitude) };
  return areaWeather();
}
async function byNetwork() {
  try {
    const p = await networkLocation();
    if (p.adcode) {
      const weather = await query(
        "https://restapi.amap.com/v3/weather/weatherInfo?key=" +
          import.meta.env.VITE_WEATHER_KEY +
          "&city=" +
          p.adcode,
      );
      const live = weather.lives?.[0];
      if (live?.weather && live.temperature != null) return { ...live, city: p.city };
    } else if (p.latitude != null) return await forecast(p);
    else return p;
  } catch {
    /* Try the independent weather provider. */
  }
  return areaWeather();
}
async function areaWeather() {
  const data = await query("https://wttr.in/?format=j1");
  const cur = data.current_condition?.[0],
    city = data.nearest_area?.[0]?.areaName?.[0]?.value;
  if (!city || cur?.temp_C == null || !Number.isFinite(Number(cur.temp_C)))
    throw Error("城市不可用");
  return {
    city,
    weather: enWeatherToText(cur.weatherDesc?.[0]?.value?.trim()),
    temperature: Number(cur.temp_C),
    winddirection: windEnToText(cur.winddir16Point),
    windpower: kmhToBeaufort(Number(cur.windspeedKmph)),
  };
}
export async function cityWeather(place, ask = false) {
  if (place) return forecast(place);
  let granted = false;
  try {
    granted = (await navigator.permissions?.query({ name: "geolocation" }))?.state === "granted";
  } catch {
    /* Older browsers. */
  }
  if ((granted || ask) && navigator.geolocation) {
    try {
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          maximumAge: 300000,
          timeout: 6000,
          enableHighAccuracy: false,
        }),
      );
      return { ...(await forecast(pos.coords)), source: "设备定位" };
    } catch {
      if (ask) throw Error("定位失败，请检查权限或搜索城市");
    }
  }
  return { ...(await byNetwork()), source: "网络估算" };
}

// WMO 天气代码 → 中文
const wmoCodeToText = (code) => {
  const map = {
    0: "晴",
    1: "晴间多云",
    2: "多云",
    3: "阴",
    45: "雾",
    48: "冻雾",
    51: "小毛毛雨",
    53: "毛毛雨",
    55: "大毛毛雨",
    56: "冻毛毛雨",
    57: "强冻毛毛雨",
    61: "小雨",
    63: "中雨",
    65: "大雨",
    66: "冻雨",
    67: "强冻雨",
    71: "小雪",
    73: "中雪",
    75: "大雪",
    77: "雪粒",
    80: "小阵雨",
    81: "阵雨",
    82: "强阵雨",
    85: "小阵雪",
    86: "大阵雪",
    95: "雷阵雨",
    96: "雷阵雨伴冰雹",
    99: "强雷阵雨伴冰雹",
  };
  return map[code] || "未知";
};

// 英文天气描述 → 中文（wttr.in 兜底用）
const enWeatherToText = (en) => {
  if (!en) return "未知";
  const key = en.toLowerCase();
  const map = [
    [["sunny", "clear"], "晴"],
    [["partly cloudy"], "多云"],
    [["cloudy", "overcast"], "阴"],
    [["mist", "fog", "haze"], "雾"],
    [["thunder"], "雷阵雨"],
    [["snow"], "雪"],
    [["sleet"], "雨夹雪"],
    [["drizzle"], "毛毛雨"],
    [["shower"], "阵雨"],
    [["rain"], "雨"],
  ];
  for (const [keys, text] of map) {
    if (keys.some((k) => key.includes(k))) return text;
  }
  return en;
};

// 风向角度 → 中文方位
const windDegToText = (deg) => {
  const dirs = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  return dirs[Math.round(deg / 45) % 8];
};

// 英文风向缩写 → 中文方位（wttr.in 兜底用）
const windEnToText = (en) => {
  const map = {
    N: "北",
    NNE: "东北",
    NE: "东北",
    ENE: "东",
    E: "东",
    ESE: "东南",
    SE: "东南",
    SSE: "南",
    S: "南",
    SSW: "西南",
    SW: "西南",
    WSW: "西",
    W: "西",
    WNW: "西北",
    NW: "西北",
    NNW: "北",
  };
  return map[en] || "无持续";
};

// 风速 km/h → 蒲福风力等级
const kmhToBeaufort = (kmh) => {
  const levels = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  for (let i = 0; i < levels.length; i++) {
    if (kmh < levels[i]) return i;
  }
  return 12;
};
