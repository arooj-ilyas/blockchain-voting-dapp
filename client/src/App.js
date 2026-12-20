import React, { useEffect, useState, useCallback } from "react";
import Web3 from "web3";
import SimpleVotingArtifact from "./SimpleVoting.json";

function formatBlockchainError(err, fallbackMessage = "Transaction failed.") {
  if (!err) return fallbackMessage;

  const rawText = [
    err.reason,
    err.data?.message,
    err.cause?.message,
    err.message,
  ]
    .filter(Boolean)
    .join(" | ");

  const revertMatch =
    rawText.match(
      /revert(?:ed with reason string)?\s+['"]?([^'"|\n}]+)['"]?/i,
    ) || rawText.match(/execution reverted:\s*([^|\n}]+)/i);

  const reason = revertMatch ? revertMatch[1].trim() : "";

  const friendlyMessages = {
    "Only admin allowed": "Only the contract admin can close voting.",
    "Voting is closed": "Voting has been closed by the admin.",
    "Voting deadline has passed": "The voting deadline has passed.",
    "Voting already closed": "Voting is already closed.",
    "Already voted": "This account has already cast a vote.",
    "Invalid proposal": "Selected proposal index is invalid.",
    "Proposal name required": "Please enter a non-empty proposal title.",
    "Proposal description required":
      "Please enter a non-empty proposal description.",
    "Duration must be > 0": "Voting duration must be greater than zero.",
    "Quorum must be > 0": "Quorum threshold must be greater than zero.",
  };

  if (reason && friendlyMessages[reason]) {
    return `${friendlyMessages[reason]} (On-chain reason: "${reason}")`;
  }
  if (reason) {
    return `Transaction reverted on-chain: "${reason}"`;
  }
  if (/insufficient funds/i.test(rawText)) {
    return "Insufficient ETH balance in the selected account to cover gas.";
  }
  if (/network|connection|fetch|econnrefused/i.test(rawText)) {
    return "Unable to reach Ganache at http://127.0.0.1:8545. Confirm Ganache is running.";
  }

  return fallbackMessage;
}

function App() {
  const [web3, setWeb3] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState("");
  const [admin, setAdmin] = useState("");
  const [votingActive, setVotingActive] = useState(false);
  const [deadlineText, setDeadlineText] = useState("");
  const [quorumVotes, setQuorumVotes] = useState(0);
  const [totalVotesCast, setTotalVotesCast] = useState(0);
  const [quorumMet, setQuorumMet] = useState(false);
  const [contract, setContract] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [hasVoted, setHasVoted] = useState(false);
  const [newProposalName, setNewProposalName] = useState("");
  const [newProposalDesc, setNewProposalDesc] = useState("");
  const [activityLog, setActivityLog] = useState([]);
  const [status, setStatus] = useState("Connecting to Ganache...");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadBlockchainData = useCallback(
    async (selectedAccountOverride = null) => {
      try {
        setErrorMessage("");
        const web3Instance = new Web3("http://127.0.0.1:8545");
        const availableAccounts = await web3Instance.eth.getAccounts();
        const activeAccount =
          selectedAccountOverride || availableAccounts[0] || "";
        const networkId = await web3Instance.eth.net.getId();
        const deployedNetwork = SimpleVotingArtifact.networks[networkId];

        if (!deployedNetwork) {
          setStatus(`SimpleVoting not deployed on network ID ${networkId}`);
          setErrorMessage(
            `No deployment artifact found for network ID ${networkId}. Run 'truffle migrate --reset' and copy SimpleVoting.json.`,
          );
          return;
        }

        const votingContract = new web3Instance.eth.Contract(
          SimpleVotingArtifact.abi,
          deployedNetwork.address,
        );

        const contractAdmin = await votingContract.methods.admin().call();
        const active = await votingContract.methods.isVotingActive().call();
        const deadlineSec = Number(
          await votingContract.methods.votingDeadline().call(),
        );
        const formattedDeadline = new Date(deadlineSec * 1000).toLocaleString();
        const requiredQuorum = Number(
          await votingContract.methods.quorumVotes().call(),
        );
        const castCount = Number(
          await votingContract.methods.totalVotesCast().call(),
        );
        const isQuorumReached = await votingContract.methods
          .quorumReached()
          .call();

        const count = Number(
          await votingContract.methods.getProposalCount().call(),
        );
        const loadedProposals = [];
        for (let i = 0; i < count; i++) {
          const proposal = await votingContract.methods.proposals(i).call();
          loadedProposals.push({
            id: i,
            name: proposal.name,
            description: proposal.description,
            voteCount: Number(proposal.voteCount),
          });
        }

        const voted = activeAccount
          ? await votingContract.methods.hasVoted(activeAccount).call()
          : false;

        const rawEvents = await votingContract.getPastEvents("allEvents", {
          fromBlock: 0,
          toBlock: "latest",
        });

        const formattedEvents = rawEvents
          .filter((ev) => ev.event)
          .map((ev, idx) => {
            const { event, returnValues, blockNumber, transactionHash } = ev;
            let summary = "";

            if (event === "ProposalCreated") {
              const propId = Number(returnValues.proposalId);
              summary = `Proposal #${propId + 1} ("${returnValues.name}") created by ${returnValues.creator}`;
            } else if (event === "VoteCast") {
              const propId = Number(returnValues.proposalId);
              const propName =
                loadedProposals[propId]?.name || `Proposal #${propId + 1}`;
              summary = `${returnValues.voter} voted for "${propName}" (total: ${Number(returnValues.newVoteCount)})`;
            } else if (event === "VotingClosed") {
              const closedTime = new Date(
                Number(returnValues.closedAt) * 1000,
              ).toLocaleString();
              summary = `Voting closed by ${returnValues.closedBy} at ${closedTime}`;
            } else {
              summary = `${event} event emitted`;
            }

            return {
              id: `${transactionHash}-${event}-${idx}`,
              event,
              summary,
              blockNumber: Number(blockNumber),
            };
          })
          .reverse();

        setWeb3(web3Instance);
        setAccounts(availableAccounts);
        setAccount(activeAccount);
        setAdmin(contractAdmin);
        setVotingActive(active);
        setDeadlineText(formattedDeadline);
        setQuorumVotes(requiredQuorum);
        setTotalVotesCast(castCount);
        setQuorumMet(isQuorumReached);
        setContract(votingContract);
        setProposals(loadedProposals);
        setHasVoted(voted);
        setActivityLog(formattedEvents);
        setStatus("Connected to local Ganache");
      } catch (err) {
        setStatus("Connection issue");
        setErrorMessage(
          formatBlockchainError(
            err,
            "Failed to load blockchain state from Ganache.",
          ),
        );
      }
    },
    [],
  );

  useEffect(() => {
    loadBlockchainData();
  }, [loadBlockchainData]);

  const handleAccountChange = async (e) => {
    const nextAccount = e.target.value;
    setAccount(nextAccount);
    setErrorMessage("");
    if (contract && nextAccount) {
      try {
        const voted = await contract.methods.hasVoted(nextAccount).call();
        setHasVoted(voted);
      } catch (err) {
        setErrorMessage(
          formatBlockchainError(
            err,
            "Failed to check voter status for selected account.",
          ),
        );
      }
    }
  };

  const handleCreateProposal = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    const trimmedName = newProposalName.trim();
    const trimmedDesc = newProposalDesc.trim();

    if (!trimmedName || !trimmedDesc) {
      setErrorMessage(
        "Please enter both a proposal title and description before submitting.",
      );
      return;
    }
    if (!contract || !account) return;

    try {
      setIsSubmitting(true);
      setStatus("Creating proposal on Ganache...");
      await contract.methods.createProposal(trimmedName, trimmedDesc).send({
        from: account,
        gas: 350000,
      });
      setNewProposalName("");
      setNewProposalDesc("");
      await loadBlockchainData(account);
      setStatus("New proposal created on-chain!");
    } catch (err) {
      setStatus("Proposal creation did not complete");
      setErrorMessage(formatBlockchainError(err, "Failed to create proposal."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (proposalId) => {
    if (!contract || !account || !web3) return;
    setErrorMessage("");
    try {
      setIsSubmitting(true);
      setStatus(`Submitting vote for Proposal #${proposalId + 1}...`);
      await contract.methods.vote(proposalId).send({
        from: account,
        gas: 200000,
      });
      await loadBlockchainData(account);
      setStatus("Vote confirmed on Ganache!");
    } catch (err) {
      setStatus("Vote did not complete");
      setErrorMessage(formatBlockchainError(err, "Failed to cast vote."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseVoting = async () => {
    if (!contract || !account) return;
    setErrorMessage("");
    try {
      setIsSubmitting(true);
      setStatus("Closing voting on Ganache...");
      await contract.methods.closeVoting().send({
        from: account,
        gas: 200000,
      });
      await loadBlockchainData(account);
      setStatus("Voting is now closed.");
    } catch (err) {
      setStatus("Close voting did not complete");
      setErrorMessage(formatBlockchainError(err, "Failed to close voting."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAdmin =
    account && admin && account.toLowerCase() === admin.toLowerCase();

  const maxVotes = proposals.reduce((max, p) => Math.max(max, p.voteCount), 0);
  const topProposals =
    maxVotes > 0 ? proposals.filter((p) => p.voteCount === maxVotes) : [];

  const getStandingSummary = () => {
    if (maxVotes === 0) return "No votes cast yet.";
    if (topProposals.length > 1) {
      const names = topProposals.map((p) => p.name).join(" & ");
      return votingActive
        ? `Tied in lead (${maxVotes} votes each): ${names}`
        : `Poll ended in a tie (${maxVotes} votes each): ${names}`;
    }
    const leader = topProposals[0];
    return votingActive
      ? `Leading: ${leader.name} (${leader.voteCount} votes)`
      : `Winner: ${leader.name} (${leader.voteCount} votes)`;
  };

  return (
    <div
      style={{ maxWidth: 680, margin: "2rem auto", fontFamily: "sans-serif" }}
    >
      <h1>Proposal Voting DApp</h1>
      <p>
        <strong>Status:</strong> {status}
      </p>

      {errorMessage && (
        <div
          role="alert"
          style={{
            backgroundColor: "#fdecea",
            color: "#8a1c13",
            border: "1px solid #e57373",
            borderRadius: 6,
            padding: "0.75rem 1rem",
            marginBottom: "1rem",
          }}
        >
          <strong>Notice:</strong> {errorMessage}
        </div>
      )}

      <p>
        <strong>Poll State:</strong>{" "}
        {votingActive ? "Open" : "Closed / Expired"}
      </p>
      <p>
        <strong>Voting Deadline:</strong> {deadlineText || "N/A"}
      </p>
      <p>
        <strong>Quorum:</strong> {totalVotesCast} / {quorumVotes} votes cast{" "}
        <span>({quorumMet ? "Reached" : "Not yet reached"})</span>
      </p>

      <div style={{ marginBottom: "0.75rem" }}>
        <label htmlFor="account-select">
          <strong>Active Account: </strong>
        </label>
        <select
          id="account-select"
          value={account}
          onChange={handleAccountChange}
          disabled={isSubmitting}
          style={{ padding: "0.35rem", maxWidth: "100%" }}
        >
          {accounts.map((acc) => (
            <option key={acc} value={acc}>
              {acc}
              {admin && acc.toLowerCase() === admin.toLowerCase()
                ? " (Admin)"
                : ""}
            </option>
          ))}
        </select>
      </div>

      <p>
        <strong>Already Voted:</strong> {hasVoted ? "Yes" : "No"}
      </p>
      <p>
        <strong>Standings:</strong> {getStandingSummary()}
      </p>

      {isAdmin && votingActive && (
        <div style={{ marginBottom: "1rem" }}>
          <button onClick={handleCloseVoting} disabled={isSubmitting}>
            Close Voting (Admin)
          </button>
        </div>
      )}

      <h2>Create a New Proposal</h2>
      <form
        onSubmit={handleCreateProposal}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.5rem",
          marginBottom: "1.5rem",
        }}
      >
        <input
          type="text"
          placeholder="Enter proposal title..."
          value={newProposalName}
          onChange={(e) => setNewProposalName(e.target.value)}
          disabled={!votingActive || isSubmitting}
          style={{ padding: "0.5rem" }}
        />
        <input
          type="text"
          placeholder="Enter proposal description..."
          value={newProposalDesc}
          onChange={(e) => setNewProposalDesc(e.target.value)}
          disabled={!votingActive || isSubmitting}
          style={{ padding: "0.5rem" }}
        />
        <button
          type="submit"
          disabled={!votingActive || isSubmitting}
          style={{ alignSelf: "flex-start" }}
        >
          Add Proposal
        </button>
      </form>

      <h2>Proposals</h2>
      {proposals.map((p) => {
        const isLeading = maxVotes > 0 && p.voteCount === maxVotes;
        return (
          <div
            key={p.id}
            style={{
              border: isLeading ? "2px solid #2e7d32" : "1px solid #ccc",
              borderRadius: 6,
              padding: "0.75rem 1rem",
              marginBottom: "0.75rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
            }}
          >
            <div>
              <div>
                <strong>{p.name}</strong>
                {isLeading && (
                  <span style={{ marginLeft: "0.5rem", fontWeight: 600 }}>
                    {votingActive ? "(Leading)" : "(Winner)"}
                  </span>
                )}
              </div>
              <div style={{ color: "#444", margin: "0.25rem 0" }}>
                {p.description}
              </div>
              <div>Votes: {p.voteCount}</div>
            </div>
            <button
              onClick={() => handleVote(p.id)}
              disabled={hasVoted || !votingActive || isSubmitting}
            >
              {!votingActive ? "Poll Closed" : hasVoted ? "Voted" : "Vote"}
            </button>
          </div>
        );
      })}

      <h2>On-Chain Activity Log</h2>
      {activityLog.length === 0 ? (
        <p>No contract events recorded yet.</p>
      ) : (
        <ul style={{ paddingLeft: "1.2rem" }}>
          {activityLog.map((item) => (
            <li key={item.id} style={{ marginBottom: "0.4rem" }}>
              <strong>[{item.event}]</strong> {item.summary}{" "}
              <span style={{ color: "#666" }}>(Block #{item.blockNumber})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default App;
