// Asks the weather services. The National Weather Service often fails once and then answers,
// and when it is busy it asks for about five seconds before the next try.
import {API, PLACE} from "./weather.js";

export const STALE = 18 * 3_600_000; // a forecast older than this may be wrong

export async function get(url, waits = [1500, 5000]) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} from ${url}`);
    return await response.json();
  } catch (error) {
    if (waits.length === 0) throw error;
    await new Promise((resolve) => setTimeout(resolve, waits[0]));
    return get(url, waits.slice(1));
  }
}

export const getWarnings = () => get(`${API}/alerts/active?point=${PLACE}`);
// The forecasts for the city: "forecast" for the days, "forecastHourly" for the hours.
export function getForecasts() {
  const place = get(`${API}/points/${PLACE}`);
  return (field) => place.then(({properties}) => get(`${properties[field]}?units=si`));
}
