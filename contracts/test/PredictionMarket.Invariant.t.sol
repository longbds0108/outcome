// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {PredictionMarketTestBase} from "./PredictionMarket.Base.t.sol";
import {PredictionMarket} from "../PredictionMarket.sol";
import {MockERC20} from "../test-helpers/MockERC20.sol";

/// @dev Drives bounded place / resolve / cancel / expire / claim actions and tracks ghost totals.
contract MarketHandler is Test {
    PredictionMarket public market;
    MockERC20 public usdc;
    address public resolver;
    address public finalizer;
    address public admin;

    address[] public actors;
    uint256 public ghostStaked;
    uint256 public ghostClaimed;

    constructor(PredictionMarket m, MockERC20 u, address r, address f, address a) {
        market = m;
        usdc = u;
        resolver = r;
        finalizer = f;
        admin = a;
        for (uint256 i; i < 5; ++i) actors.push(makeAddr(string(abi.encodePacked("actor", vm.toString(i)))));
    }

    function actorsLength() external view returns (uint256) {
        return actors.length;
    }

    function place(uint256 seed, uint8 sideSeed, uint256 amount) external {
        if (market.status() != PredictionMarket.Status.Open) return;
        address who = actors[seed % actors.length];
        uint8 side = (sideSeed % 2) + 1;
        amount = bound(amount, market.minStake(), 1e13);
        usdc.mint(who, amount);
        vm.startPrank(who);
        usdc.approve(address(market), amount);
        market.place(side, amount);
        vm.stopPrank();
        ghostStaked += amount;
    }

    function resolve(uint8 outcomeSeed) external {
        PredictionMarket.Status s = market.status();
        if (s != PredictionMarket.Status.Open && s != PredictionMarket.Status.Closed) return;
        if (market.proposedOutcome() != PredictionMarket.Side.None) return;
        uint8 outcome = (outcomeSeed % 2) + 1;
        vm.warp(market.closeTime());
        vm.prank(resolver);
        market.propose(outcome, "ipfs://e");
        vm.warp(block.timestamp + market.challengeWindow());
        vm.prank(finalizer);
        market.finalize(outcome);
    }

    function cancel() external {
        PredictionMarket.Status s = market.status();
        if (s == PredictionMarket.Status.Finalized || s == PredictionMarket.Status.Cancelled) return;
        vm.prank(admin);
        market.cancel("handler");
    }

    function expire() external {
        if (market.status() == PredictionMarket.Status.Finalized) return;
        vm.warp(market.resolveDeadline() + 1);
    }

    function claim(uint256 seed) external {
        address who = actors[seed % actors.length];
        (,, bool done, uint256 claimable,) = market.positionOf(who);
        if (done || claimable == 0) return;
        uint256 before = usdc.balanceOf(who);
        vm.prank(who);
        market.claim();
        ghostClaimed += usdc.balanceOf(who) - before;
    }
}

contract PredictionMarketInvariantTest is PredictionMarketTestBase {
    MarketHandler internal handler;

    function setUp() public override {
        super.setUp();
        handler = new MarketHandler(market, usdc, resolver, finalizer, admin);
        targetContract(address(handler));
    }

    /// Escrow always equals everything staked minus everything claimed.
    function invariant_EscrowEqualsStakedMinusClaimed() public view {
        assertEq(usdc.balanceOf(address(market)), handler.ghostStaked() - handler.ghostClaimed());
    }

    function invariant_PoolsEqualStaked() public view {
        assertEq(market.totalYes() + market.totalNo(), handler.ghostStaked());
    }

    function invariant_ClaimsNeverExceedStaked() public view {
        assertLe(handler.ghostClaimed(), handler.ghostStaked());
    }

    /// Escrow always covers every outstanding claimable amount.
    function invariant_EscrowCoversOutstandingClaims() public view {
        uint256 outstanding;
        for (uint256 i; i < handler.actorsLength(); ++i) {
            (,,, uint256 claimable,) = market.positionOf(handler.actors(i));
            outstanding += claimable;
        }
        assertGe(usdc.balanceOf(address(market)), outstanding);
    }

    /// Per-wallet stakes always sum to the side pools.
    function invariant_PerWalletStakeSumsMatchPools() public view {
        uint256 y;
        uint256 n;
        for (uint256 i; i < handler.actorsLength(); ++i) {
            y += market.stake(handler.actors(i), 1);
            n += market.stake(handler.actors(i), 2);
        }
        assertEq(y, market.totalYes());
        assertEq(n, market.totalNo());
    }
}
