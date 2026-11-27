import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from 'viem'

/** Contract custom errors (PredictionMarket, PredictionMarketFactory, Ownable) mapped to user copy. */
const MESSAGES: Record<string, string> = {
  ZeroAddress: 'An address is missing.',
  EmptyQuestion: 'The question is empty.',
  EmptyRules: 'The rules are empty.',
  InvalidCloseTime: 'The close time must be in the future.',
  InvalidChallengeWindow: 'The review window must be between 1 minute and 30 days.',
  InvalidResolveDeadline: 'The result deadline must be more than two review windows after the close time.',
  ResolverIsFinalizer: 'The resolver and the finalizer must be different addresses.',
  Unauthorized: 'This wallet is not allowed to do that.',
  InvalidSide: 'Pick YES or NO.',
  NotOpen: 'Orders are closed for this market.',
  StakeTooSmall: 'The amount is below the minimum order.',
  UnexpectedReceivedAmount: 'The USDC received did not match the amount.',
  MarketInactive: 'This market is already settled or cancelled.',
  AlreadyProposed: 'A result was already proposed.',
  NotClosed: 'Orders are still open.',
  ProposalTooLate: 'It is too late to propose a result.',
  EmptyEvidence: 'Add evidence for the result.',
  NoProposal: 'No result has been proposed.',
  OutcomeMismatch: 'The confirmed result must match the proposal.',
  ChallengeWindowActive: 'The review window has not ended.',
  ResolutionExpired: 'The result deadline has passed.',
  AlreadyClaimed: 'Already claimed.',
  NothingToClaim: 'Nothing to claim.',
  NotClaimable: 'Claims are not open yet.',
  MarketIndexOutOfBounds: 'Market not found.',
  OwnableUnauthorizedAccount: 'Only the factory owner can do that.',
  ERC20InsufficientBalance: 'Not enough USDC.',
  ERC20InsufficientAllowance: 'The USDC approval is too low.',
}

const REJECT = /user (rejected|denied|cancel)|rejected the request|request rejected|NotAllowedError|operation either timed out or was not allowed|ACTION_REJECTED/i

export function isUserRejection(e: unknown): boolean {
  if (e instanceof BaseError && e.walk((x) => x instanceof UserRejectedRequestError)) return true
  const code = (e as { code?: number | string } | null)?.code
  if (code === 4001 || code === 'ACTION_REJECTED') return true
  const name = (e as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'AbortError') return true
  return REJECT.test(e instanceof Error ? e.message : String(e ?? ''))
}

/** Short, readable message for any wallet, RPC or revert error. */
export function parseOnchainError(e: unknown): string {
  if (e instanceof BaseError) {
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError)
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName
      if (name && MESSAGES[name]) return MESSAGES[name]
      if (name) return `The contract rejected it: ${name}`
      if (revert.reason) return revert.reason
    }
  }
  const raw = e instanceof BaseError ? e.shortMessage : e instanceof Error ? e.message : String(e ?? '')
  for (const [name, msg] of Object.entries(MESSAGES)) if (raw.includes(name)) return msg
  if (/insufficient funds|exceeds balance/i.test(raw)) return 'Not enough USDC for the network fee.'
  if (/reverted/i.test(raw)) return 'The contract rejected this transaction.'
  if (/fetch|network|timeout/i.test(raw)) return 'Network error. Try again.'
  return raw.split('\n')[0].slice(0, 200) || 'Something went wrong.'
}
