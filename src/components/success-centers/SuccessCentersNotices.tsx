import { Link } from "react-router-dom";

import { InfoCallout } from "@/components/member/app";
import { PHASE1_PROJECTION_NOTICE } from "@/lib/activation/labels";
import { SUCCESS_CENTERS_COPY } from "@/lib/success-centers/labels";
import { useGetMyStatusQuery } from "@/store/api/meApi";
import { useAppSelector } from "@/store/hooks";
import { ROUTES } from "@/utils/constants";

/**
 * Approved notices for the Success Centers pages (Project Context §12): the
 * Phase 1 notice always, and the access notice until Funding Access is active.
 */
export function SuccessCentersNotices() {
  const signedIn = useAppSelector((state) => Boolean(state.auth.token));
  const statusQuery = useGetMyStatusQuery(undefined, { skip: !signedIn });
  const needsAccess =
    !signedIn ||
    statusQuery.data?.selectionAllowance.reason === "PLANNING_ACCESS_REQUIRED";

  return (
    <div className="mb-5 space-y-3">
      <InfoCallout>{PHASE1_PROJECTION_NOTICE}</InfoCallout>
      {needsAccess ? (
        <InfoCallout>
          {SUCCESS_CENTERS_COPY.accessNotice}
          {signedIn ? (
            <>
              {" "}
              <Link to={ROUTES.ENROLLMENT} className="font-bold text-info hover:underline">
                Get Funding Access
              </Link>
            </>
          ) : null}
        </InfoCallout>
      ) : null}
    </div>
  );
}
