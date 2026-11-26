// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {PredictionMarket} from "./PredictionMarket.sol";

/// @title Owner-operated registry and deployer of Yes/No USDC markets
/// @notice Supply Arc USDC as the constructor token argument; amounts use its 6 decimals.
/// @dev Compatible with Solidity 0.8.28. Markets use plain new, not proxies or clones.
contract PredictionMarketFactory is Ownable2Step {
    /// @notice Configuration field order is part of the createMarket tuple ABI.
    struct CreateParams {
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

    IERC20 public immutable usdc;
    address[] public markets;
    mapping(address => bool) public isMarket;

    error ZeroAddress();
    error EmptyQuestion();
    error EmptyRules();
    error InvalidCloseTime();
    error InvalidChallengeWindow();
    error InvalidResolveDeadline();
    error ResolverIsFinalizer();
    error MarketIndexOutOfBounds();

    event MarketCreated(
        uint256 indexed id,
        address indexed market,
        address indexed creator,
        string question,
        uint64 closeTime,
        uint64 resolveDeadline
    );

    /// @notice Sets the initial owner and common token; both must be nonzero.
    /// @dev Ownable enforces the initialOwner nonzero check with OwnableInvalidOwner.
    constructor(address initialOwner, IERC20 usdc_) Ownable(initialOwner) {
        if (address(usdc_) == address(0)) revert ZeroAddress();
        usdc = usdc_;
    }

    /// @notice Creates and registers a market; IDs are zero-based registry indexes.
    function createMarket(CreateParams calldata p) external onlyOwner returns (address market) {
        if (bytes(p.question).length == 0) revert EmptyQuestion();
        if (bytes(p.rules).length == 0) revert EmptyRules();
        if (p.closeTime <= block.timestamp) revert InvalidCloseTime();
        if (p.challengeWindow < 60 seconds || p.challengeWindow > 30 days) revert InvalidChallengeWindow();
        if (uint256(p.resolveDeadline) <= uint256(p.closeTime) + 2 * uint256(p.challengeWindow)) {
            revert InvalidResolveDeadline();
        }
        if (p.admin == address(0) || p.resolver == address(0) || p.finalizer == address(0)) {
            revert ZeroAddress();
        }
        if (p.resolver == p.finalizer) revert ResolverIsFinalizer();

        PredictionMarket.MarketParams memory params;
        params.question = p.question;
        params.rules = p.rules;
        params.source = p.source;
        params.closeTime = p.closeTime;
        params.resolveDeadline = p.resolveDeadline;
        params.challengeWindow = p.challengeWindow;
        params.minStake = p.minStake;
        params.admin = p.admin;
        params.resolver = p.resolver;
        params.finalizer = p.finalizer;
        market = address(new PredictionMarket(usdc, params));
        uint256 id = markets.length;
        markets.push(market);
        isMarket[market] = true;
        emit MarketCreated(id, market, msg.sender, p.question, p.closeTime, p.resolveDeadline);
    }

    /// @notice Number of registered markets.
    function marketCount() external view returns (uint256) {
        return markets.length;
    }

    /// @notice Market at zero-based index i; reverts if out of bounds.
    function marketAt(uint256 i) external view returns (address) {
        if (i >= markets.length) revert MarketIndexOutOfBounds();
        return markets[i];
    }

    /// @notice Clamped page; returns an empty array for zero limit or offset past the end.
    function getMarkets(uint256 offset, uint256 limit) external view returns (address[] memory page) {
        uint256 count = markets.length;
        if (offset >= count) return new address[](0);
        uint256 length = count - offset;
        if (limit < length) length = limit;
        page = new address[](length);
        for (uint256 i; i < length; ++i) page[i] = markets[offset + i];
    }
}
