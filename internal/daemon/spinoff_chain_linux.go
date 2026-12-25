//go:build linux

package daemon

import "sort"

// WorkerChainFeature is the default-off experiment for showing a handed-over
// worker and its successors as one piece of work. Off, every field Taskfleet
// added for continuation is ignored and an unknown status word stays unknown.
const WorkerChainFeature = "worker-chain-row"

func workerChainOn(home string) bool {
	return home != "" && experimentOn(home, WorkerChainFeature)
}

// spinoffChain is one continuation chain, oldest first. Active is the last
// worker in the chain known to this inventory: its state, question, waits,
// attention and time stand for the chain.
type spinoffChain struct {
	Members []nativeSpinoff
	Active  nativeSpinoff
}

// spinoffChains groups runs by Taskfleet's optional predecessor/successor
// links. Missing links, unknown ids and cycles never hide a run: a run that
// connects to nothing is a chain of one.
func spinoffChains(runs []nativeSpinoff) []spinoffChain {
	byID := make(map[string]int, len(runs))
	duplicate := false
	for i, r := range runs {
		if taskfleetIDPattern.MatchString(r.ID) {
			if _, seen := byID[r.ID]; seen {
				duplicate = true
			} else {
				byID[r.ID] = i
			}
		}
	}
	if duplicate {
		// Synthetic inventories may reuse a placeholder id. Never drop a
		// row because of it: each run is its own chain.
		chains := make([]spinoffChain, 0, len(runs))
		for _, r := range runs {
			chains = append(chains, spinoffChain{Members: []nativeSpinoff{r}, Active: r})
		}
		return chains
	}
	adj := map[string][]string{}
	next := map[string]string{}
	prev := map[string]string{}
	connect := func(a, b string) {
		if a == "" || b == "" || a == b {
			return
		}
		if _, ok := byID[a]; !ok {
			return
		}
		if _, ok := byID[b]; !ok {
			return
		}
		adj[a] = append(adj[a], b)
		adj[b] = append(adj[b], a)
	}
	for _, r := range runs {
		if _, ok := byID[r.ID]; !ok {
			continue
		}
		if r.PredecessorRunID != "" {
			if _, ok := byID[r.PredecessorRunID]; ok && r.PredecessorRunID != r.ID {
				connect(r.PredecessorRunID, r.ID)
				if _, exists := next[r.PredecessorRunID]; !exists {
					next[r.PredecessorRunID] = r.ID
				}
				if _, exists := prev[r.ID]; !exists {
					prev[r.ID] = r.PredecessorRunID
				}
			}
		}
		if r.SuccessorRunID != "" {
			if _, ok := byID[r.SuccessorRunID]; ok && r.SuccessorRunID != r.ID {
				connect(r.ID, r.SuccessorRunID)
				next[r.ID] = r.SuccessorRunID
				if _, exists := prev[r.SuccessorRunID]; !exists {
					prev[r.SuccessorRunID] = r.ID
				}
			}
		}
	}
	seen := map[string]bool{}
	var chains []spinoffChain
	orderedIDs := make([]string, 0, len(runs))
	for _, r := range runs {
		if _, ok := byID[r.ID]; ok && !seen[r.ID] {
			orderedIDs = append(orderedIDs, r.ID)
		}
	}
	sortByRun := func(ids []string, newest bool) {
		sort.SliceStable(ids, func(i, j int) bool {
			a, b := runs[byID[ids[i]]], runs[byID[ids[j]]]
			if a.CreatedAt != b.CreatedAt {
				if newest {
					return a.CreatedAt > b.CreatedAt
				}
				return a.CreatedAt < b.CreatedAt
			}
			return a.ID < b.ID
		})
	}
	for _, start := range orderedIDs {
		if seen[start] {
			continue
		}
		// Collect the undirected component in deterministic order.
		comp := []string{}
		stack := []string{start}
		seen[start] = true
		for len(stack) > 0 {
			id := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			comp = append(comp, id)
			neighbors := append([]string(nil), adj[id]...)
			sort.Strings(neighbors)
			for _, n := range neighbors {
				if !seen[n] {
					seen[n] = true
					stack = append(stack, n)
				}
			}
		}
		inComp := map[string]bool{}
		for _, id := range comp {
			inComp[id] = true
		}
		roots := []string{}
		for _, id := range comp {
			if p, ok := prev[id]; !ok || !inComp[p] {
				roots = append(roots, id)
			}
		}
		sortByRun(roots, false)
		visited := map[string]bool{}
		members := make([]nativeSpinoff, 0, len(comp))
		walk := func(root string) {
			for id := root; id != "" && inComp[id] && !visited[id]; id = next[id] {
				visited[id] = true
				members = append(members, runs[byID[id]])
			}
		}
		for _, root := range roots {
			walk(root)
		}
		if len(members) < len(comp) {
			// A cycle or an ambiguous link: append what is left in a stable order.
			rest := []string{}
			for _, id := range comp {
				if !visited[id] {
					rest = append(rest, id)
				}
			}
			sortByRun(rest, false)
			for _, id := range rest {
				walk(id)
				if !visited[id] {
					visited[id] = true
					members = append(members, runs[byID[id]])
				}
			}
		}
		if len(members) == 0 {
			continue
		}
		chains = append(chains, spinoffChain{Members: members, Active: members[len(members)-1]})
	}
	sort.SliceStable(chains, func(i, j int) bool {
		a, b := chains[i].Active, chains[j].Active
		if a.CreatedAt != b.CreatedAt {
			return a.CreatedAt < b.CreatedAt
		}
		return a.ID < b.ID
	})
	return chains
}

// spinoffChainFor returns the chain containing id, if the inventory names it.
func spinoffChainFor(runs []nativeSpinoff, id string) (spinoffChain, bool) {
	for _, chain := range spinoffChains(runs) {
		for _, member := range chain.Members {
			if member.ID == id {
				return chain, true
			}
		}
	}
	return spinoffChain{}, false
}

// activeSpinoff picks the worker whose facts stand for the chain containing
// r. Without a known link it is r itself.
func activeSpinoff(runs []nativeSpinoff, r nativeSpinoff) (nativeSpinoff, int, []nativeSpinoff) {
	if chain, ok := spinoffChainFor(runs, r.ID); ok {
		for i, member := range chain.Members {
			if member.ID == chain.Active.ID {
				return chain.Active, i + 1, chain.Members
			}
		}
	}
	return r, 1, []nativeSpinoff{r}
}

// activeSpinoffs returns the worker that stands for each chain, in chain order.
func activeSpinoffs(runs []nativeSpinoff) []nativeSpinoff {
	chains := spinoffChains(runs)
	active := make([]nativeSpinoff, 0, len(chains))
	for _, chain := range chains {
		active = append(active, chain.Active)
	}
	return active
}
