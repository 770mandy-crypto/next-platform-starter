// The venue address for the "מיקום האירוע" button. The button opens Waze
// straight away: with this address as the destination once it is filled in,
// and with no destination while it is empty.
export const VENUE_ADDRESS = '';

// Waze universal link: opens the Waze app on phones, or waze.com on desktop.
export function wazeLink(address) {
    return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}
