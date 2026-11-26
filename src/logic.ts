// The part of the plugin that needs no Obsidian: what is asked, how an answer is read, what the user is told.

export interface Hit {
	lat: number;
	lon: number;
	match_level?: string;
	street?: string | null;
	housenumber?: string | null;
	commune?: string | null;
	postcode?: string | null;
	weak?: boolean;
}

export type Answer =
	| { kind: 'found'; location: [number, number]; matchLevel: string; text: string }
	| { kind: 'weak'; text: string }
	| { kind: 'none' };

/** An answer that is not one of a GridPin server. */
export class NotGridPin extends Error {}

/** The server address without spaces and trailing slashes; null when it is not an http address. */
export function serverUrl(text: string): string | null {
	const url = text.trim().replace(/\/+$/, '');
	return /^https?:\/\/[^\s/?#]+[^\s?#]*$/i.test(url) ? url : null;
}

/** The address of a note's properties as one line; null when there is none to ask. */
export function addressOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const text = value.replace(/\s+/g, ' ').trim();
	return text === '' ? null : text;
}

/** The request for one address. The address travels in the body, never in the URL. */
export function request(server: string, address: string) {
	return {
		url: `${server}/v1/geocode`,
		method: 'POST',
		contentType: 'application/json',
		body: JSON.stringify({ queries: [address], k: 1 }),
		throw: false,
	};
}

function words(hit: Hit): string {
	const street = [hit.housenumber, hit.street].filter(Boolean).join(' ');
	const place = [hit.postcode, hit.commune].filter(Boolean).join(' ');
	return [street, place].filter(Boolean).join(', ');
}

/** Reads the body of /v1/geocode for one address. */
export function read(body: unknown): Answer {
	const results = (body as { results?: unknown } | null)?.results;
	const hits: unknown = Array.isArray(results) ? results[0] : undefined;
	if (!Array.isArray(hits)) throw new NotGridPin('no list of results');
	const hit = hits[0] as Hit | undefined;
	if (!hit) return { kind: 'none' };
	if (!Number.isFinite(hit.lat) || !Number.isFinite(hit.lon)) throw new NotGridPin('an answer without coordinates');
	const text = words(hit);
	if (hit.weak) return { kind: 'weak', text };
	return { kind: 'found', location: [hit.lat, hit.lon], matchLevel: hit.match_level ?? '', text };
}

export const SAY = {
	noAddress: 'GridPin: this note has no address property with text in it.',
	badServer: 'GridPin: the server address in the settings must start with http:// or https://.',
	noServer: (server: string) => `GridPin: no server answers at ${server}. Start it with: gridpin serve <country file>.`,
	status: (server: string, status: number) => `GridPin: the server at ${server} answered ${status}. The note was not changed.`,
	notGridPin: (server: string) => `GridPin: what answers at ${server} is not a GridPin server. The note was not changed.`,
	none: 'GridPin: no answer for this address. The note was not changed.',
	weak: (text: string) => `GridPin: not sure about this address (best guess: ${text}). The note was not changed.`,
	found: (text: string) => `GridPin: ${text}`,
};
