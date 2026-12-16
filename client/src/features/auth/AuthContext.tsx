import { createContext, useContext, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthUser } from "./api";
import { getCurrentUser, logoutUser } from "./api";
import { authKeys } from "./authKeys";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  logout: () => void;
  isLoggingOut: boolean;
  logoutError: boolean;
  refetch: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const meQuery = useQuery({
    queryKey: authKeys.me,
    queryFn: getCurrentUser,
    retry: false,
  });

  const logoutMutation = useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      queryClient.setQueryData(authKeys.me, null);
    },
  });

  let status: AuthStatus;

  if (meQuery.isPending) {
    status = "loading";
  } else if (meQuery.isError) {
    status = "error";
  } else if (meQuery.data) {
    status = "authenticated";
  } else {
    status = "unauthenticated";
  }

  const value: AuthContextValue = {
    user: meQuery.data ?? null,
    status,
    logout: () => logoutMutation.mutate(),
    isLoggingOut: logoutMutation.isPending,
    logoutError: logoutMutation.isError,
    refetch: () => {
      void meQuery.refetch();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
