// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @title Yes/No USDC pari-mutuel market
/// @notice Amounts are raw USDC base units (6 decimals). Rules and evidence are onchain strings.
/// @dev Compatible with Solidity 0.8.28. No fees, rescue, or dust withdrawal exists.
///      Aggregate rounding dust is at most W-1 base units for W winning wallets
///      with positive stakes (W >= 1), and is never claimable. Direct token donations
///      are excluded from all pools and payouts. Role independence means distinct
///      resolver/finalizer addresses; distinct real-world controllers cannot be enforced.
contract PredictionMarket is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Side { None, Yes, No }
    enum Status { Open, Closed, Proposed, Finalized, Cancelled, Expired }

    /// @notice Deployment configuration; timestamps and durations are seconds.
    struct MarketParams {
        string question;
        string rules;
        string source;
        uint64 closeTime;
        uint64 resolveDeadline;
        uint64 challengeWindow;
        uint256 minStake;
        address admin;
        address resolver;
        address finalizer;
    }

    /// @notice UI snapshot. Enum fields encode as uint8 in the ABI.
    struct MarketInfo {
        address admin;
        address resolver;
        address finalizer;
        string question;
        string rules;
        string source;
        bytes32 rulesHash;
        uint64 closeTime;
        uint64 resolveDeadline;
        uint64 challengeWindow;
        uint256 minStake;
        Status status;
        uint256 totalYes;
        uint256 totalNo;
        Side proposedOutcome;
        uint64 proposedAt;
        string evidenceURI;
        Side winningSide;
        string cancelReason;
        bool isRefund;
    }

    IERC20 public immutable usdc;
    address public immutable factory;
    address public immutable admin;
    address public immutable resolver;
    address public immutable finalizer;
    uint64 public immutable closeTime;
    uint64 public immutable resolveDeadline;
    uint64 public immutable challengeWindow;
    uint256 public immutable minStake;
    bytes32 public immutable rulesHash;

    string public question;
    string public rules;
    string public source;
    uint256 public totalYes;
    uint256 public totalNo;
    mapping(address => mapping(uint8 => uint256)) public stake;
    mapping(address => bool) public claimed;
    Side public proposedOutcome;
    uint64 public proposedAt;
    string public evidenceURI;
    bool public finalized;
    Side public winningSide;
    bool public cancelled;
    string public cancelReason;

    error ZeroAddress();
    error EmptyQuestion();
    error EmptyRules();
    error InvalidCloseTime();
    error InvalidChallengeWindow();
    error InvalidResolveDeadline();
    error ResolverIsFinalizer();
    error Unauthorized();
    error InvalidSide();
    error NotOpen();
    error StakeTooSmall();
    error UnexpectedReceivedAmount();
    error MarketInactive();
    error AlreadyProposed();
    error NotClosed();
    error ProposalTooLate();
    error EmptyEvidence();
    error NoProposal();
    error OutcomeMismatch();
    error ChallengeWindowActive();
    error ResolutionExpired();
    error AlreadyClaimed();
    error NothingToClaim();
    error NotClaimable();

    event PositionPlaced(address indexed user, uint8 indexed side, uint256 amount, uint256 totalYes, uint256 totalNo);
    event OutcomeProposed(address indexed resolver, uint8 indexed outcome, string evidenceURI);
    event MarketFinalized(address indexed finalizer, uint8 indexed outcome);
    event MarketCancelled(address indexed admin, string reason);
    event Claimed(address indexed user, uint256 amount, bool refund);

    /// @notice Creates a market using the supplied token, never a hardcoded address.
    /// @dev The deployer is recorded as factory. Direct deployments validate the same constraints.
    constructor(IERC20 usdc_, MarketParams memory p) {
        if (address(usdc_) == address(0) || p.admin == address(0)
            || p.resolver == address(0) || p.finalizer == address(0)) revert ZeroAddress();
        if (bytes(p.question).length == 0) revert EmptyQuestion();
        if (bytes(p.rules).length == 0) revert EmptyRules();
        if (p.closeTime <= block.timestamp) revert InvalidCloseTime();
        if (p.challengeWindow < 60 seconds || p.challengeWindow > 30 days) revert InvalidChallengeWindow();
        if (uint256(p.resolveDeadline) <= uint256(p.closeTime) + 2 * uint256(p.challengeWindow)) {
            revert InvalidResolveDeadline();
        }
        if (p.resolver == p.finalizer) revert ResolverIsFinalizer();
        usdc = usdc_;
        factory = msg.sender;
        admin = p.admin;
        resolver = p.resolver;
        finalizer = p.finalizer;
        closeTime = p.closeTime;
        resolveDeadline = p.resolveDeadline;
        challengeWindow = p.challengeWindow;
        minStake = p.minStake;
        question = p.question;
        rules = p.rules;
        source = p.source;
        rulesHash = keccak256(abi.encode(
            p.question, p.rules, p.source, p.closeTime, p.resolveDeadline, p.challengeWindow
        ));
    }

    /// @notice Lifecycle at the current timestamp; expiry overrides an unfinalized proposal.
    function status() public view returns (Status) {
        if (cancelled) return Status.Cancelled;
        if (finalized) return Status.Finalized;
        if (block.timestamp > resolveDeadline) return Status.Expired;
        if (proposedOutcome != Side.None) return Status.Proposed;
        if (block.timestamp < closeTime) return Status.Open;
        return Status.Closed;
    }

    /// @notice Adds a Yes (1) or No (2) position; a wallet may own both.
    function place(uint8 side, uint256 amount) external nonReentrant {
        if (side != uint8(Side.Yes) && side != uint8(Side.No)) revert InvalidSide();
        if (status() != Status.Open) revert NotOpen();
        if (amount < minStake) revert StakeTooSmall();
        uint256 beforeBalance = usdc.balanceOf(address(this));
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        uint256 afterBalance = usdc.balanceOf(address(this));
        if (afterBalance < beforeBalance) revert UnexpectedReceivedAmount();
        uint256 received = afterBalance - beforeBalance;
        if (received != amount) revert UnexpectedReceivedAmount();
        stake[msg.sender][side] += received;
        if (side == uint8(Side.Yes)) totalYes += received;
        else totalNo += received;
        emit PositionPlaced(msg.sender, side, received, totalYes, totalNo);
    }

    /// @notice Resolver proposes once, leaving a full challenge window before the deadline.
    function propose(uint8 outcome, string calldata evidenceURI_) external {
        if (msg.sender != resolver) revert Unauthorized();
        if (cancelled || finalized) revert MarketInactive();
        if (outcome != uint8(Side.Yes) && outcome != uint8(Side.No)) revert InvalidSide();
        if (proposedOutcome != Side.None) revert AlreadyProposed();
        if (block.timestamp < closeTime) revert NotClosed();
        if (block.timestamp + uint256(challengeWindow) > resolveDeadline) revert ProposalTooLate();
        if (bytes(evidenceURI_).length == 0) revert EmptyEvidence();
        proposedOutcome = Side(outcome);
        // The preceding deadline check bounds this cast to uint64.
        proposedAt = uint64(block.timestamp);
        evidenceURI = evidenceURI_;
        emit OutcomeProposed(msg.sender, outcome, evidenceURI_);
    }

    /// @notice Independent finalizer confirms, but cannot substitute, the proposed outcome.
    function finalize(uint8 confirmedOutcome) external {
        if (msg.sender != finalizer) revert Unauthorized();
        if (cancelled || finalized) revert MarketInactive();
        if (proposedOutcome == Side.None) revert NoProposal();
        if (confirmedOutcome != uint8(proposedOutcome)) revert OutcomeMismatch();
        if (block.timestamp < uint256(proposedAt) + uint256(challengeWindow)) revert ChallengeWindowActive();
        if (block.timestamp > resolveDeadline) revert ResolutionExpired();
        finalized = true;
        winningSide = proposedOutcome;
        emit MarketFinalized(msg.sender, confirmedOutcome);
    }

    /// @notice Admin may cancel any unfinalized, uncancelled market, including after expiry.
    function cancel(string calldata reason) external {
        if (msg.sender != admin) revert Unauthorized();
        if (finalized || cancelled) revert MarketInactive();
        cancelled = true;
        cancelReason = reason;
        emit MarketCancelled(msg.sender, reason);
    }

    /// @notice True for cancellation, unresolved expiry, or a finalized empty winning pool.
    function isRefund() public view returns (bool) {
        return cancelled || (!finalized && block.timestamp > resolveDeadline)
            || (finalized && _sideTotal(winningSide) == 0);
    }

    /// @notice Claims once: both stakes on refund, otherwise the floor-rounded winning payout.
    /// @dev Dust of at most W-1 base units for W positive-stake winning wallets stays locked forever.
    function claim() external nonReentrant {
        if (claimed[msg.sender]) revert AlreadyClaimed();
        bool refund = isRefund();
        if (!refund && !finalized) revert NotClaimable();
        uint256 amount = _claimable(msg.sender, refund);
        if (amount == 0) revert NothingToClaim();
        claimed[msg.sender] = true;
        usdc.safeTransfer(msg.sender, amount);
        emit Claimed(msg.sender, amount, refund);
    }

    /// @notice Returns the UI snapshot in the documented MarketInfo field order.
    function getInfo() external view returns (MarketInfo memory info) {
        info.admin = admin;
        info.resolver = resolver;
        info.finalizer = finalizer;
        info.question = question;
        info.rules = rules;
        info.source = source;
        info.rulesHash = rulesHash;
        info.closeTime = closeTime;
        info.resolveDeadline = resolveDeadline;
        info.challengeWindow = challengeWindow;
        info.minStake = minStake;
        info.status = status();
        info.totalYes = totalYes;
        info.totalNo = totalNo;
        info.proposedOutcome = proposedOutcome;
        info.proposedAt = proposedAt;
        info.evidenceURI = evidenceURI;
        info.winningSide = winningSide;
        info.cancelReason = cancelReason;
        info.isRefund = isRefund();
    }

    /// @notice Position and current payout; claimable is zero before settlement or after claiming.
    function positionOf(address user) external view returns (
        uint256 yesStake, uint256 noStake, bool claimedFlag, uint256 claimable, bool refund
    ) {
        yesStake = stake[user][uint8(Side.Yes)];
        noStake = stake[user][uint8(Side.No)];
        claimedFlag = claimed[user];
        refund = isRefund();
        if (!claimedFlag && (refund || finalized)) claimable = _claimable(user, refund);
    }

    /// @notice Hypothetical payout if side wins after adding addAmount, independent of lifecycle.
    /// @dev Returns zero for an invalid side or zero hypothetical side pool. Uses full-precision mulDiv.
    function quotePayout(address user, uint8 side, uint256 addAmount) external view returns (uint256) {
        if (side != uint8(Side.Yes) && side != uint8(Side.No)) return 0;
        uint256 denominator = _sideTotal(Side(side)) + addAmount;
        if (denominator == 0) return 0;
        return Math.mulDiv(stake[user][side] + addAmount, totalYes + totalNo + addAmount, denominator);
    }

    function _sideTotal(Side side) private view returns (uint256) {
        if (side == Side.Yes) return totalYes;
        if (side == Side.No) return totalNo;
        return 0;
    }

    function _claimable(address user, bool refund) private view returns (uint256) {
        if (refund) return stake[user][uint8(Side.Yes)] + stake[user][uint8(Side.No)];
        return Math.mulDiv(stake[user][uint8(winningSide)], totalYes + totalNo, _sideTotal(winningSide));
    }
}
