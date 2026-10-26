import { useMemo } from "react";

import { useAppSelector } from "@/store/hooks";
import { useListMySelectionsQuery } from "@/store/api/successCenterBrowseApi";

/** Program ids the participant already has an ACTIVE selection for. */
export function useSelectedProgramIds() {
  // Visitors browsing before sign-up have no selections to look up.
  const signedIn = useAppSelector((state) => Boolean(state.auth.token));
  const query = useListMySelectionsQuery(undefined, { skip: !signedIn });
  const ids = useMemo(
    () =>
      new Set(
        (query.data ?? [])
          .map((selection) => selection.programId?._id)
          .filter((id): id is string => Boolean(id)),
      ),
    [query.data],
  );
  return { ids, isLoading: query.isLoading };
}
