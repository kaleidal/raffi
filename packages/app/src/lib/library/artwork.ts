const METAHUB_BACKDROP = /^(https:\/\/images\.metahub\.space\/background\/)(?:medium|big)\//;

/** The smallest version of a backdrop, for glows that blur it beyond recognition anyway. */
export const smallBackdrop = (url: string) => url.replace(METAHUB_BACKDROP, "$1small/");
