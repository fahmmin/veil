const { expect } = require("chai");
const hre = require("hardhat");
const { decodeAbiParameters, encodeFunctionData, keccak256, namehash, parseAbi, parseEther, toHex } = require("viem");
const { packetToBytes } = require("viem/ens");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const PARENT = "backend.eth";
const textAbi = parseAbi(["function text(bytes32 node, string key) view returns (string)"]);
const payAbi = parseAbi(["function pay() payable", "function fail()"]);
const pay = encodeFunctionData({ abi: payAbi, functionName: "pay" });

describe("AgentAccount", () => {
  let resolver, target, other, account, asAgent, owner, agent, stranger, pub;

  async function text(name, key) {
    const data = encodeFunctionData({ abi: textAbi, functionName: "text", args: [namehash(name), key] });
    const out = await resolver.read.resolve([toHex(packetToBytes(name)), data]);
    return decodeAbiParameters([{ type: "string" }], out)[0];
  }
  async function create(label, targets, value = parseEther("1")) {
    await resolver.write.createAgent(
      [label, agent.account.address, parseEther("0.1"), parseEther("0.25"), targets, parseEther("0.01"), "https://example.org/mcp", "Pays for data"],
      { value }
    );
    const address = await resolver.read.accountOf([keccak256(toHex(label))]);
    return hre.viem.getContractAt("AgentAccount", address);
  }

  beforeEach(async () => {
    [owner, agent, stranger] = await hre.viem.getWalletClients();
    pub = await hre.viem.getPublicClient();
    resolver = await hre.viem.deployContract("ApiResolver", [toHex(packetToBytes(PARENT)), owner.account.address, "0x0000000000000000000000000000000000000000"]);
    target = await hre.viem.deployContract("TestTarget");
    other = await hre.viem.deployContract("TestTarget");
    account = await create("trade", [target.address]);
    asAgent = await hre.viem.getContractAt("AgentAccount", account.address, { client: { wallet: agent } });
  });

  it("is created funded, named and owned by the main wallet", async () => {
    expect(await pub.getBalance({ address: account.address })).to.equal(parseEther("0.99"));
    expect((await account.read.owner()).toLowerCase()).to.equal(owner.account.address.toLowerCase());
    expect(await text(`trade.agents.${PARENT}`, "limit-per-call")).to.equal(parseEther("0.1").toString());
    expect(await text(`trade.agents.${PARENT}`, "restricted")).to.equal("true");
    await expect(create("trade", [])).to.be.rejectedWith("LabelTaken");
  });

  it("lets the agent spend inside its limits", async () => {
    await asAgent.write.execute([target.address, parseEther("0.1"), pay]);
    expect(await target.read.received()).to.equal(parseEther("0.1"));
    expect(await text(`trade.agents.${PARENT}`, "spent-today")).to.equal(parseEther("0.1").toString());
  });

  it("rejects a call over the per-call limit", async () => {
    await expect(asAgent.write.execute([target.address, parseEther("0.11"), pay])).to.be.rejectedWith("OverCallLimit");
  });

  it("rejects a call that would pass the daily limit, and resets the next day", async () => {
    await asAgent.write.execute([target.address, parseEther("0.1"), pay]);
    await asAgent.write.execute([target.address, parseEther("0.1"), pay]);
    await expect(asAgent.write.execute([target.address, parseEther("0.1"), pay])).to.be.rejectedWith("OverDayLimit");
    await time.increase(24 * 60 * 60);
    await asAgent.write.execute([target.address, parseEther("0.1"), pay]);
    expect(await account.read.spentToday()).to.equal(parseEther("0.1"));
  });

  it("rejects a target outside its purpose", async () => {
    await expect(asAgent.write.execute([other.address, 1n, pay])).to.be.rejectedWith("TargetNotAllowed");
    const open = await create("research", []);
    const openAsAgent = await hre.viem.getContractAt("AgentAccount", open.address, { client: { wallet: agent } });
    await openAsAgent.write.execute([other.address, 1n, pay]);
    expect(await other.read.received()).to.equal(1n);
  });

  it("stops spending the moment its name is removed", async () => {
    await resolver.write.removeAgent(["trade"]);
    await expect(asAgent.write.execute([target.address, 1n, pay])).to.be.rejectedWith("SwitchedOff");
  });

  it("only obeys the agent key, and only the owner can manage it", async () => {
    const asStranger = await hre.viem.getContractAt("AgentAccount", account.address, { client: { wallet: stranger } });
    await expect(asStranger.write.execute([target.address, 1n, pay])).to.be.rejectedWith("NotAgent");
    await expect(asAgent.write.withdraw([agent.account.address, 1n])).to.be.rejectedWith("NotOwner");
    await expect(asAgent.write.setLimits([parseEther("9"), parseEther("9")])).to.be.rejectedWith("NotOwner");
    await account.write.withdraw([owner.account.address, parseEther("0.99")]);
    expect(await pub.getBalance({ address: account.address })).to.equal(0n);
  });

  it("passes on the target's own error and counts nothing for it", async () => {
    const fail = encodeFunctionData({ abi: payAbi, functionName: "fail" });
    await expect(asAgent.write.execute([target.address, 0n, fail])).to.be.rejectedWith("target said no");
    expect(await account.read.calls()).to.equal(0n);
  });

  it("adds up every agent's activity under rep", async () => {
    const open = await create("research", []);
    const openAsAgent = await hre.viem.getContractAt("AgentAccount", open.address, { client: { wallet: agent } });
    await asAgent.write.execute([target.address, parseEther("0.1"), pay]);
    await openAsAgent.write.execute([other.address, parseEther("0.05"), pay]);
    await openAsAgent.write.execute([other.address, parseEther("0.05"), pay]);
    expect(await text(`rep.${PARENT}`, "agents")).to.equal("2");
    expect(await text(`rep.${PARENT}`, "calls")).to.equal("3");
    expect(await text(`rep.${PARENT}`, "volume")).to.equal(parseEther("0.2").toString());
  });

  it("keeps a removed wallet's record under the name", async () => {
    await asAgent.write.execute([target.address, parseEther("0.1"), pay]);
    await resolver.write.removeAgent(["trade"]);
    expect(await text(`rep.${PARENT}`, "agents")).to.equal("0");
    expect(await text(`rep.${PARENT}`, "calls")).to.equal("1");
    expect(await text(`rep.${PARENT}`, "volume")).to.equal(parseEther("0.1").toString());
  });
});
