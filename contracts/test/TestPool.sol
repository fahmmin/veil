// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Test-only stand-ins for a Uniswap v3 pool and its tokens. Never deployed to a live network.
contract TestToken {
    uint8 public immutable decimals;

    constructor(uint8 decimals_) {
        decimals = decimals_;
    }
}

contract TestPool {
    address public immutable token0;
    address public immutable token1;
    uint160 public sqrtPriceX96;

    constructor(address token0_, address token1_, uint160 sqrtPriceX96_) {
        token0 = token0_;
        token1 = token1_;
        sqrtPriceX96 = sqrtPriceX96_;
    }

    function setSqrtPriceX96(uint160 value) external {
        sqrtPriceX96 = value;
    }

    function slot0() external view returns (uint160, int24, uint16, uint16, uint16, uint8, bool) {
        return (sqrtPriceX96, 0, 0, 0, 0, 0, true);
    }
}

/// A payable target that counts what it receives.
contract TestTarget {
    uint256 public received;

    function pay() external payable {
        received += msg.value;
    }

    function fail() external pure {
        revert("target said no");
    }
}

/// Stands in for Semaphore in unit tests: accepts a proof unless its first point is zero.
/// The real verifier is exercised on Sepolia by scripts/burner-run.js.
contract TestSemaphore {
    struct Proof {
        uint256 merkleTreeDepth;
        uint256 merkleTreeRoot;
        uint256 nullifier;
        uint256 message;
        uint256 scope;
        uint256[8] points;
    }

    uint256 public added;

    function createGroup() external pure returns (uint256) {
        return 7;
    }

    function addMember(uint256, uint256) external {
        added += 1;
    }

    function verifyProof(uint256, Proof calldata proof) external pure returns (bool) {
        return proof.points[0] != 0;
    }
}
