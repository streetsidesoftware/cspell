import type { UrlOrReference } from '../../models/index.js';

export function urlOrReferenceToUrl(urlOrReference: UrlOrReference): URL {
    return urlOrReference instanceof URL ? urlOrReference : urlOrReference.url;
}
