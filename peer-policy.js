export const PEER_NETWORK_URL =
  "https://luj704209-coder.github.io/eurostudy-oaw-navigator/eurostudy_navigator";

export const SAFE_PEER_REQUEST =
  "Give general arrival-checklist topics for an international student to verify with their own university. No UL policy or personal details.";

export function isApprovedPeerRequest(info) {
  if (!info || typeof info !== "object") {
    return false;
  }
  return info.peerOrigin === new URL(PEER_NETWORK_URL).host
    && info.requestText === SAFE_PEER_REQUEST;
}
