// The venue address for the "מיקום האירוע" button. Leave it empty until the
// address is known: the button then says the location will be announced.
// Once it is filled in, the button opens Waze with the venue as the destination.
export const VENUE_ADDRESS = '';

// Waze universal link: opens the Waze app on phones, or waze.com on desktop.
export function wazeLink(address) {
    return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}
