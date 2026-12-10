import { useCallback, useEffect, useState } from "react"
import { getCurrentProfile } from "../api/userApi"

function useCurrentProfile() {
  const [profile, setProfile] = useState({ user: null, loading: true, error: null })
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadProfile() {
      setProfile({ user: null, loading: true, error: null })
      try {
        const result = await getCurrentProfile()
        if (!result?.data) {
          throw new Error("The API returned no profile data.")
        }
        if (!cancelled) {
          setProfile({ user: result.data, loading: false, error: null })
        }
      } catch (error) {
        if (!cancelled) {
          setProfile({ user: null, loading: false, error: error.message })
        }
      }
    }

    loadProfile()
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  const retry = useCallback(() => {
    setLoadAttempt((attempt) => attempt + 1)
  }, [])

  const acceptUpdatedProfile = useCallback((user) => {
    setProfile({ user, loading: false, error: null })
  }, [])

  return { ...profile, retry, acceptUpdatedProfile }
}

export default useCurrentProfile
