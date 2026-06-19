"use client";

import { useTRPC } from "@/trpc/client";
import React from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import ErrorState from "@/components/error-state";
import { authClient } from "@/lib/auth-client";
import { CallActive } from "../components/call-active";
import LoadingState from "@/components/loading-state";

interface Props {
  meetingId: string;
}

export const CallView = ({ meetingId }: Props) => {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.meetings.getOne.queryOptions({ id: meetingId }),
  );
  const { data: sessionData, isPending: isSessionPending } = authClient.useSession();

  if (data.status === "completed") {
    return (
      <div className="flex h-screen items-center justify-center">
        <ErrorState
          title="Meeting has ended"
          description="This meeting has ended. You can no longer join this meeting."
        />
      </div>
    );
  }

  if (isSessionPending || !sessionData?.user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-blue-600 via-blue-700 to-blue-900">
        <LoadingState title="Connecting" description="Preparing your active sandbox workspace..." />
      </div>
    );
  }

  return (
    <CallActive
      meetingName={data.name}
      meetingId={meetingId}
      creatorId={data.userId}
      userId={sessionData.user.id}
    />
  );
};
