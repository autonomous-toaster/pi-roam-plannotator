// The Plannotator plugin's page-only contract: the Annotations side panel's token (`AnnotationsPane`, a side entry of
// `SessionParts`), named by `web.tsx` alone (contract.ts is shared with the server facet, which has no page API).

import { plannotatorWeb } from "./web-plugin.ts";

/**
 * The side panel of the session's remarks (a side entry of `SessionParts`): every comment not sent yet, in one place,
 * each row's group titled by what it is on, editable and deletable, with one global Send Feedback at its foot (its
 * caret: Send with a note…). Opened from the session header's Remarks button (and closed by its tab's ×, as any side
 * entry).
 */
export const AnnotationsPane = plannotatorWeb.sidePart<undefined>("annotations");
