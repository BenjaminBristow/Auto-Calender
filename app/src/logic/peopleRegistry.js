function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export function normalizeAlias(rawName) {
  return rawName.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function resolvePersonId(rawName, workplace) {
  const key = normalizeAlias(rawName);
  return workplace?.alias_lookup?.[key] || null;
}

export function getSuggestedMatches(rawName, state) {
  const key = normalizeAlias(rawName);
  return Object.values(state.people)
    .map((person) => {
      const bestDist = Math.min(
        ...person.aliases.map((alias) => levenshtein(key, alias)),
        levenshtein(key, normalizeAlias(person.display_name))
      );
      return { person, distance: bestDist };
    })
    .sort((a, b) => a.distance - b.distance)
    .map((entry) => entry.person);
}

export function linkAliasToPerson(state, workplaceId, rawName, personId) {
  const key = normalizeAlias(rawName);
  const person = state.people[personId];
  const workplace = state.workplaces[workplaceId];
  if (!person || !workplace) return state;

  if (!person.aliases.includes(key)) {
    person.aliases.push(key);
  }
  workplace.alias_lookup[key] = personId;
  return state;
}

export function createNewPerson(state, workplaceId, rawName, isMe = false) {
  const key = normalizeAlias(rawName);
  const personId = `p_${crypto.randomUUID().slice(0, 8)}`;

  state.people[personId] = {
    person_id: personId,
    display_name: rawName.trim(),
    is_me: isMe,
    aliases: [key],
  };

  if (state.workplaces[workplaceId]) {
    state.workplaces[workplaceId].alias_lookup[key] = personId;
  }

  return personId;
}