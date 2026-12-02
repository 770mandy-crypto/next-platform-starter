// The Waze link for the venue: the address must be encoded, and the link
// must ask Waze to start navigating right away.
import assert from 'node:assert/strict';
import test from 'node:test';
import { wazeLink } from './wedding/venue.js';

test('builds a Waze navigation link with the address encoded', () => {
    const url = new URL(wazeLink('רחוב הרצל 1, תל אביב'));
    assert.equal(url.origin + url.pathname, 'https://waze.com/ul');
    assert.equal(url.searchParams.get('q'), 'רחוב הרצל 1, תל אביב');
    assert.equal(url.searchParams.get('navigate'), 'yes');
});
