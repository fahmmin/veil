// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {AgentAccount} from "./AgentAccount.sol";
import {BurnerRegistry} from "./BurnerRegistry.sol";

interface IUniswapV3PoolState {
    function slot0() external view returns (uint160 sqrtPriceX96, int24, uint16, uint16, uint16, uint8, bool);
    function token0() external view returns (address);
    function token1() external view returns (address);
}

interface IDecimals {
    function decimals() external view returns (uint8);
}

/// @title ApiResolver: an API whose endpoints are ENS subnames.
/// @notice Set this contract as the resolver of a parent name. The ENS Universal Resolver then
/// sends every lookup under that name here (ENSIP-10 wildcard), and each answer is computed
/// from chain state at call time:
///   <pair>.price.<parent>   text "price"  -> live Uniswap v3 price
///   <agent>.agents.<parent> addr + text   -> an AI agent's account and card (ENSIP-26 keys)
///   price.<parent>, agents.<parent>       text "list" -> what exists
///   rep.<parent>            text          -> activity of every agent account, added up
///   <b1>.burners.<parent>   addr + text   -> a throwaway trading wallet and its pseudonym
///   <pseudonym>.anon.<parent> text        -> the record of all wallets behind one pseudonym
contract ApiResolver is Ownable {
    bytes4 private constant TEXT = 0x59d1d43c; // text(bytes32,string)
    bytes4 private constant ADDR = 0x3b3b57de; // addr(bytes32)
    bytes4 private constant ADDR_COIN = 0xf1cb7e06; // addr(bytes32,uint256)
    uint256 private constant COIN_ETH = 60;
    uint256 private constant Q96 = 2 ** 96;

    bytes32 private constant PRICE = keccak256("price");
    bytes32 private constant AGENTS = keccak256("agents");
    bytes32 private constant REP = keccak256("rep");
    bytes32 private constant BURNERS = keccak256("burners");
    bytes32 private constant ANON = keccak256("anon");

    /// keccak256 of the DNS-encoded parent name, so one deployment serves exactly one parent.
    bytes32 public immutable parentHash;
    BurnerRegistry public immutable burners;

    /// Calls and volume of agent wallets that were removed: the record outlives the wallet.
    uint256 public retiredCalls;
    uint256 public retiredVolume;

    struct Feed {
        address pool;
        bool baseIsToken0;
        uint8 decimals0;
        uint8 decimals1;
    }

    struct Agent {
        address account;
        string endpoint; // MCP URL, served as agent-endpoint[mcp]
        string context; // what the agent does, served as agent-context
    }

    mapping(bytes32 => Feed) private feeds;
    mapping(bytes32 => Agent) private agents;
    string[] private feedLabels;
    string[] private agentLabels;

    event FeedSet(string label, address pool, bool baseIsToken0);
    event AgentSet(string label, address account, string endpoint);
    event AgentRemoved(string label);

    error UnknownPool();
    error EmptyLabel();
    error ZeroAccount();
    error LabelTaken();

    constructor(bytes memory parentDnsName, address owner_, BurnerRegistry burners_) Ownable(owner_) {
        parentHash = keccak256(parentDnsName);
        burners = burners_;
    }

    // ---- Owner: what the API serves

    /// @param label e.g. "eth-usdc"; served at <label>.price.<parent>
    /// @param baseIsToken0 true when the first asset in the label is the pool's token0
    function setFeed(string calldata label, address pool, bool baseIsToken0) external onlyOwner {
        if (bytes(label).length == 0) revert EmptyLabel();
        if (pool.code.length == 0) revert UnknownPool();
        bytes32 id = keccak256(bytes(label));
        if (feeds[id].pool == address(0)) feedLabels.push(label);
        IUniswapV3PoolState p = IUniswapV3PoolState(pool);
        feeds[id] = Feed(pool, baseIsToken0, IDecimals(p.token0()).decimals(), IDecimals(p.token1()).decimals());
        emit FeedSet(label, pool, baseIsToken0);
    }

    /// @param label e.g. "research"; served at <label>.agents.<parent>
    function setAgent(string calldata label, address account, string calldata endpoint, string calldata context)
        external
        onlyOwner
    {
        if (bytes(label).length == 0) revert EmptyLabel();
        if (account == address(0)) revert ZeroAccount();
        bytes32 id = keccak256(bytes(label));
        if (agents[id].account == address(0)) agentLabels.push(label);
        agents[id] = Agent(account, endpoint, context);
        emit AgentSet(label, account, endpoint);
    }

    /// Deploys a limited account for an agent and gives it a name, in one transaction.
    /// @param agentKey the key the agent signs with; it receives `gasForKey` of the ETH sent
    /// @param targets contracts the account may call; empty means any
    function createAgent(
        string calldata label,
        address agentKey,
        uint256 maxPerCall,
        uint256 maxPerDay,
        address[] calldata targets,
        uint256 gasForKey,
        string calldata endpoint,
        string calldata context
    ) external payable onlyOwner returns (address account) {
        if (bytes(label).length == 0) revert EmptyLabel();
        bytes32 id = keccak256(bytes(label));
        if (agents[id].account != address(0)) revert LabelTaken();
        account = address(
            new AgentAccount{value: msg.value - gasForKey}(owner(), address(this), id, agentKey, maxPerCall, maxPerDay, targets)
        );
        agentLabels.push(label);
        agents[id] = Agent(account, endpoint, context);
        (bool ok,) = agentKey.call{value: gasForKey}("");
        require(ok);
        emit AgentSet(label, account, endpoint);
    }

    /// The account registered under a label hash. Agent accounts check this before every spend.
    function accountOf(bytes32 labelHash) external view returns (address) {
        return agents[labelHash].account;
    }

    /// After this the agent's name stops resolving: that is how an agent is switched off.
    function removeAgent(string calldata label) external onlyOwner {
        bytes32 id = keccak256(bytes(label));
        address account = agents[id].account;
        if (account == address(0)) return;
        if (account.code.length > 0) {
            retiredCalls += AgentAccount(payable(account)).calls();
            retiredVolume += AgentAccount(payable(account)).volume();
        }
        delete agents[id];
        uint256 n = agentLabels.length;
        for (uint256 i = 0; i < n; i++) {
            if (keccak256(bytes(agentLabels[i])) == id) {
                agentLabels[i] = agentLabels[n - 1];
                agentLabels.pop();
                break;
            }
        }
        emit AgentRemoved(label);
    }

    // ---- ENSIP-10: every lookup under the parent lands here

    function resolve(bytes calldata name, bytes calldata data) external view returns (bytes memory) {
        bytes4 selector = bytes4(data[:4]);
        (bytes32 route, bytes32 leaf) = _route(name);

        if (selector == TEXT) {
            (, string memory key) = abi.decode(data[4:], (bytes32, string));
            return abi.encode(_text(route, leaf, key));
        }
        if (selector == ADDR) {
            return abi.encode(_addr(route, leaf));
        }
        if (selector == ADDR_COIN) {
            (, uint256 coin) = abi.decode(data[4:], (bytes32, uint256));
            address a = coin == COIN_ETH ? _addr(route, leaf) : address(0);
            return abi.encode(a == address(0) ? bytes("") : abi.encodePacked(a));
        }
        return "";
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x9061b923 /* IExtendedResolver */ || id == 0x01ffc9a7; /* ERC-165 */
    }

    // ---- Routing

    /// Splits a DNS-encoded name into (route, leaf):
    ///   <parent>                -> (0, 0)
    ///   price.<parent>          -> ("price", 0)        the list of feeds
    ///   eth-usdc.price.<parent> -> ("price", "eth-usdc")
    /// Anything else, or a name under a different parent, gives a route no branch answers.
    function _route(bytes calldata name) private view returns (bytes32 route, bytes32 leaf) {
        if (keccak256(name) == parentHash) return (0, 0);
        (bytes calldata first, uint256 afterFirst) = _label(name, 0);
        if (keccak256(name[afterFirst:]) == parentHash) return (keccak256(first), 0);
        (bytes calldata second, uint256 afterSecond) = _label(name, afterFirst);
        if (keccak256(name[afterSecond:]) == parentHash) return (keccak256(second), keccak256(first));
        return (bytes32(type(uint256).max), 0);
    }

    function _label(bytes calldata name, uint256 offset) private pure returns (bytes calldata label, uint256 next) {
        uint256 len = uint8(name[offset]);
        next = offset + 1 + len;
        label = name[offset + 1:next];
    }

    // ---- Answers

    function _addr(bytes32 route, bytes32 leaf) private view returns (address) {
        if (route == AGENTS) return agents[leaf].account;
        if (route == BURNERS && leaf != 0) return burners.accountOf(leaf);
        return address(0);
    }

    function _text(bytes32 route, bytes32 leaf, string memory key) private view returns (string memory) {
        bytes32 k = keccak256(bytes(key));

        if (route == 0) {
            if (k == keccak256("description")) return "An API served by an ENS resolver. Every endpoint is a subname.";
            if (k == keccak256("endpoints")) return "price,agents,rep,burners,anon";
            return "";
        }
        if (route == PRICE) {
            if (leaf == 0) return k == keccak256("list") ? _join(feedLabels) : "";
            Feed memory f = feeds[leaf];
            if (f.pool == address(0)) return "";
            if (k == keccak256("price")) return _price(f);
            if (k == keccak256("pool")) return Strings.toHexString(f.pool);
            if (k == keccak256("block")) return Strings.toString(block.number);
            if (k == keccak256("description")) return "Live Uniswap v3 pool price, read when you resolve this name.";
            return "";
        }
        if (route == AGENTS) {
            if (leaf == 0) return k == keccak256("list") ? _join(agentLabels) : "";
            Agent storage a = agents[leaf];
            if (a.account == address(0)) return "";
            if (k == keccak256("agent-endpoint[mcp]")) return a.endpoint;
            if (k == keccak256("agent-context")) return a.context;
            return _walletText(a.account, k);
        }
        if (route == REP && leaf == 0) {
            if (k == keccak256("agents")) return Strings.toString(agentLabels.length);
            bool wantCalls = k == keccak256("calls");
            if (!wantCalls && k != keccak256("volume")) return "";
            uint256 total = wantCalls ? retiredCalls : retiredVolume;
            for (uint256 i = 0; i < agentLabels.length; i++) {
                address account = agents[keccak256(bytes(agentLabels[i]))].account;
                if (account.code.length == 0) continue;
                total += wantCalls ? AgentAccount(payable(account)).calls() : AgentAccount(payable(account)).volume();
            }
            return Strings.toString(total);
        }
        if (route == BURNERS) {
            if (leaf == 0) {
                if (k == keccak256("list")) return burners.list();
                if (k == keccak256("members")) return Strings.toString(burners.members());
                return "";
            }
            address account = burners.accountOf(leaf);
            if (account == address(0)) return "";
            if (k == keccak256("pseudonym")) return burners.pseudonymLabel(burners.pseudonymOf(leaf));
            return _walletText(account, k);
        }
        if (route == ANON && leaf != 0) {
            uint256 pseudonym = burners.pseudonymByLabel(leaf);
            if (pseudonym == 0) return "";
            (uint256 walletCount, uint256 calls, uint256 volume) = burners.record(pseudonym);
            if (k == keccak256("wallets")) return Strings.toString(walletCount);
            if (k == keccak256("calls")) return Strings.toString(calls);
            if (k == keccak256("volume")) return Strings.toString(volume);
            return "";
        }
        return "";
    }

    /// Live numbers of a wallet, shared by named agents and burners.
    function _walletText(address account, bytes32 k) private view returns (string memory) {
        if (k == keccak256("account")) return Strings.toHexString(account);
        if (k == keccak256("balance")) return Strings.toString(account.balance);
        if (account.code.length == 0) return ""; // a plain address has no limits to report
        AgentAccount acct = AgentAccount(payable(account));
        if (k == keccak256("limit-per-call")) return Strings.toString(acct.maxPerCall());
        if (k == keccak256("limit-per-day")) return Strings.toString(acct.maxPerDay());
        if (k == keccak256("spent-today")) return Strings.toString(acct.spentToday());
        if (k == keccak256("calls")) return Strings.toString(acct.calls());
        if (k == keccak256("restricted")) return acct.restricted() ? "true" : "false";
        return "";
    }

    /// Price of the base asset in the quote asset, in whole units, with 6 decimals ("2500.000000").
    function _price(Feed memory f) private view returns (string memory) {
        (uint160 sqrtPriceX96,,,,,,) = IUniswapV3PoolState(f.pool).slot0();
        // token1 per token0 in raw units, scaled by 2^96
        uint256 ratioX96 = Math.mulDiv(sqrtPriceX96, sqrtPriceX96, Q96);
        if (ratioX96 == 0) return "";
        uint256 scaled = f.baseIsToken0
            ? Math.mulDiv(ratioX96, 1e6 * 10 ** f.decimals0, Q96) / 10 ** f.decimals1
            : Math.mulDiv(1e6 * 10 ** f.decimals1, Q96, ratioX96) / 10 ** f.decimals0;
        bytes memory frac = bytes(Strings.toString(1e6 + (scaled % 1e6))); // "1" + six digits
        frac[0] = ".";
        return string.concat(Strings.toString(scaled / 1e6), string(frac));
    }

    function _join(string[] storage items) private view returns (string memory out) {
        for (uint256 i = 0; i < items.length; i++) {
            out = i == 0 ? items[i] : string.concat(out, ",", items[i]);
        }
    }
}
