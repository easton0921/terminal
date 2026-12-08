import httpClient from "../../../api/httpClient"

const USER_PATH = "/users"

export async function updateCurrentProfile(profile) {
  return httpClient.patch(`${USER_PATH}/profile`, profile)
}
