// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IAgentRegistry {
    function accountOf(bytes32 labelHash) external view returns (address);
}

/// @title AgentAccount: a wallet an AI agent can spend from, inside limits its owner set.
/// @notice The agent holds one key and can only call execute(). Every call is checked against:
///   1. the name: the account must still be listed at <label>.agents.<parent> in the registry
///      (the ENS resolver). Remove the name and the agent can no longer spend.
///   2. the purpose: if targets were given, only those contracts can be called.
///   3. the limits: ETH per call and ETH per day.
/// The owner (the main wallet) can change limits, swap the agent key and take the money back.
contract AgentAccount {
    address public immutable owner;
    address public immutable registry;
    bytes32 public immutable labelHash;

    address public agent;
    uint256 public maxPerCall;
    uint256 public maxPerDay;
    bool public restricted; // true: only allowed targets
    mapping(address => bool) public allowed;

    uint256 public day; // day number of the last spend
    uint256 public spentOnDay;
    uint256 public calls; // lifetime, feeds the reputation roll-up
    uint256 public volume;

    event Executed(address indexed target, uint256 value, bytes4 selector);
    event LimitsSet(uint256 maxPerCall, uint256 maxPerDay);
    event AgentKeySet(address agent);

    error NotAgent();
    error NotOwner();
    error SwitchedOff();
    error TargetNotAllowed(address target);
    error OverCallLimit(uint256 value, uint256 limit);
    error OverDayLimit(uint256 wouldSpend, uint256 limit);

    // shortcut: limits count ETH sent, not ERC-20 amounts; do not allow a token contract as a
    // target until token limits exist.
    constructor(
        address owner_,
        address registry_,
        bytes32 labelHash_,
        address agent_,
        uint256 maxPerCall_,
        uint256 maxPerDay_,
        address[] memory targets
    ) payable {
        owner = owner_;
        registry = registry_;
        labelHash = labelHash_;
        agent = agent_;
        maxPerCall = maxPerCall_;
        maxPerDay = maxPerDay_;
        restricted = targets.length > 0;
        for (uint256 i = 0; i < targets.length; i++) allowed[targets[i]] = true;
    }

    receive() external payable {}

    function execute(address target, uint256 value, bytes calldata data) external returns (bytes memory) {
        if (msg.sender != agent) revert NotAgent();
        if (IAgentRegistry(registry).accountOf(labelHash) != address(this)) revert SwitchedOff();
        if (restricted && !allowed[target]) revert TargetNotAllowed(target);
        if (value > maxPerCall) revert OverCallLimit(value, maxPerCall);

        uint256 spent = spentToday() + value;
        if (spent > maxPerDay) revert OverDayLimit(spent, maxPerDay);
        day = block.timestamp / 1 days;
        spentOnDay = spent;
        calls += 1;
        volume += value;

        (bool ok, bytes memory out) = target.call{value: value}(data);
        if (!ok) {
            assembly {
                revert(add(out, 32), mload(out))
            }
        }
        emit Executed(target, value, data.length >= 4 ? bytes4(data[:4]) : bytes4(0));
        return out;
    }

    function spentToday() public view returns (uint256) {
        return day == block.timestamp / 1 days ? spentOnDay : 0;
    }

    // ---- Owner

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setLimits(uint256 maxPerCall_, uint256 maxPerDay_) external onlyOwner {
        maxPerCall = maxPerCall_;
        maxPerDay = maxPerDay_;
        emit LimitsSet(maxPerCall_, maxPerDay_);
    }

    function setAgentKey(address agent_) external onlyOwner {
        agent = agent_;
        emit AgentKeySet(agent_);
    }

    function withdraw(address payable to, uint256 amount) external onlyOwner {
        (bool ok,) = to.call{value: amount}("");
        require(ok);
    }
}
