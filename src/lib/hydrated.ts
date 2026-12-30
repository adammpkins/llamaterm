import { ref } from 'vue'

/**
 * False until the page in the file has become the live one. Anything that depends on the
 * visitor (system, stored settings, the address's #part) has to wait for it: the first
 * rendering must be exactly the one in the file, or Vue leaves the old attributes standing.
 */
export const hydrated = ref(false)
