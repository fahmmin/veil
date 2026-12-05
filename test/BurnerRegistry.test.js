const { expect } = require("chai");
const hre = require("hardhat");
const { decodeAbiParameters, encodeFunctionData, keccak256, namehash, parseAbi, parseEther, toHex } = require("viem");
const { packetToBytes } = require("viem/ens");

const PARENT = "backend.eth";
const textAbi = parseAbi(["function text(bytes32 node, string key) view returns (string)", "function addr(bytes32 node) view returns (address)"]);
const pay = encodeFunctionData({ abi: parseAbi(["function pay() payable"]), functionName: "pay" });
const ALICE = 0xa11ce00000000000000000000000000000000000000000000000000000000001n; // two people's pseudonyms
const BOB = 0xb0b0000000000000000000000000000000000000000000000000000000000002n;

// The proof check itself is Semaphore's; these tests cover what this registry adds around it.
describe("BurnerRegistry", () => {
  let registry, resolver, router, scope, owner, key1, key2, key3;

  async function text(name, key) {
    const data = encodeFunctionData({ abi: textAbi, functionName: "text", args: [namehash(name), key] });
    return decodeAbiParameters([{ type: "string" }], await resolver.read.resolve([toHex(packetToBytes(name)), data]))[0];
  }
  const proofFor = (wallet, nullifier, over = {}) => ({
    merkleTreeDepth: 1n, merkleTreeRoot: 1n, nullifier, message: BigInt(wallet.account.address), scope, points: [1n, 0n, 0n, 0n, 0n, 0n, 0n, 0n], ...over,
  });
  async function open(wallet, nullifier) {
    const as = await hre.viem.getContractAt("BurnerRegistry", registry.address, { client: { wallet } });
    await as.write.openBurner([proofFor(wallet, nullifier), parseEther("0.1"), parseEther("0.3")], { value: parseEther("1") });
  }
  const burner = async (label, wallet) =>
    hre.viem.getContractAt("AgentAccount", await registry.read.accountOf([keccak256(toHex(label))]), { client: { wallet } });

  beforeEach(async () => {
    [owner, key1, key2, key3] = await hre.viem.getWalletClients();
    const semaphore = await hre.viem.deployContract("TestSemaphore");
    router = await hre.viem.deployContract("TestTarget");
    registry = await hre.viem.deployContract("BurnerRegistry", [semaphore.address, router.address]);
    resolver = await hre.viem.deployContract("ApiResolver", [toHex(packetToBytes(PARENT)), owner.account.address, registry.address]);
    scope = await registry.read.SCOPE();
    await registry.write.join([111n]);
    await registry.write.join([222n]);
  });

  it("opens a wallet owned by the fresh key and names it", async () => {
    await open(key1, ALICE);
    const b1 = await burner("b1", key1);
    expect((await b1.read.owner()).toLowerCase()).to.equal(key1.account.address.toLowerCase());
    expect(await text(`burners.${PARENT}`, "list")).to.equal("b1");
    expect(await text(`burners.${PARENT}`, "members")).to.equal("2");
    expect(await text(`b1.burners.${PARENT}`, "restricted")).to.equal("true");
    const data = encodeFunctionData({ abi: [textAbi[1]], functionName: "addr", args: [namehash(`b1.burners.${PARENT}`)] });
    const [resolved] = decodeAbiParameters([{ type: "address" }], await resolver.read.resolve([toHex(packetToBytes(`b1.burners.${PARENT}`)), data]));
    expect(resolved.toLowerCase()).to.equal(b1.address.toLowerCase());
  });

  it("counts every wallet of one person under one pseudonym, and keeps people apart", async () => {
    await open(key1, ALICE);
    await open(key2, ALICE);
    await open(key3, BOB);
    await (await burner("b1", key1)).write.execute([router.address, parseEther("0.1"), pay]);
    await (await burner("b2", key2)).write.execute([router.address, parseEther("0.05"), pay]);
    await (await burner("b3", key3)).write.execute([router.address, parseEther("0.01"), pay]);

    const alice = await text(`b1.burners.${PARENT}`, "pseudonym");
    expect(await text(`b2.burners.${PARENT}`, "pseudonym")).to.equal(alice);
    expect(await text(`b3.burners.${PARENT}`, "pseudonym")).to.not.equal(alice);
    expect(await text(`${alice}.anon.${PARENT}`, "wallets")).to.equal("2");
    expect(await text(`${alice}.anon.${PARENT}`, "calls")).to.equal("2");
    expect(await text(`${alice}.anon.${PARENT}`, "volume")).to.equal(parseEther("0.15").toString());
    expect(await text(`0x${"00".repeat(20)}.anon.${PARENT}`, "calls")).to.equal("");
  });

  it("keeps the record after the wallet is emptied and thrown away", async () => {
    await open(key1, ALICE);
    const b1 = await burner("b1", key1);
    await b1.write.execute([router.address, parseEther("0.1"), pay]);
    await b1.write.withdraw([key1.account.address, parseEther("0.9")]);
    const alice = await text(`b1.burners.${PARENT}`, "pseudonym");
    expect(await text(`${alice}.anon.${PARENT}`, "calls")).to.equal("1");
  });

  it("only lets a burner trade", async () => {
    await open(key1, ALICE);
    await expect((await burner("b1", key1)).write.execute([key2.account.address, 1n, "0x"])).to.be.rejectedWith("TargetNotAllowed");
  });

  it("refuses a proof made for someone else, for another scope, or that fails the check", async () => {
    const as = await hre.viem.getContractAt("BurnerRegistry", registry.address, { client: { wallet: key2 } });
    const limits = [parseEther("0.1"), parseEther("0.3")];
    await expect(as.write.openBurner([proofFor(key1, ALICE), ...limits])).to.be.rejectedWith("ProofNotForSender");
    await expect(as.write.openBurner([proofFor(key2, ALICE, { scope: 5n }), ...limits])).to.be.rejectedWith("WrongScope");
    await expect(as.write.openBurner([proofFor(key2, ALICE, { points: [0n, 0n, 0n, 0n, 0n, 0n, 0n, 0n] }), ...limits])).to.be.rejectedWith("InvalidProof");
  });
});
