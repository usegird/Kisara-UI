export const DEPLOYMENT = __KISARA_DEPLOYMENT__;

export const HAS_TERMS: boolean = DEPLOYMENT !== null && DEPLOYMENT.terms !== null;

export const CONTACT_URL: string | null = DEPLOYMENT?.contactUrl ?? null;
