import { roadsForCity, getRoad } from '../data/roads';
import { historyForCity, historyForRoad } from '../data/history';
import { utilitiesForRoad } from '../data/utilities';
import type { ConflictGroup } from './engine';
import { lakh } from './format';

function extractRoad(question: string, cityId: string) {
  const roads = roadsForCity(cityId);
  const m = question.match(/road\s*(\d+)/i);
  if (m) return roads.find((r) => r.id.endsWith(`-ROAD-${m[1]}`));
  return roads.find((r) => question.toLowerCase().includes(r.name.split(' (')[0].toLowerCase()));
}

/** Deterministic local answer generator over the selected city's dataset — no external API required. */
export function answerQuestion(question: string, conflicts: ConflictGroup[], cityId: string, cityName: string): string {
  const q = question.toLowerCase();
  const road = extractRoad(question, cityId);

  if (road && (q.includes('why') || q.includes('risk'))) {
    const conflict = conflicts.find((c) => c.roadId === road.id);
    const hist = historyForRoad(road.id).length;
    if (conflict) {
      return `${road.name} is flagged ${conflict.risk} because ${conflict.departments.length} departments (${conflict.departments.join(', ')}) have overlapping excavation windows, the road carries ${road.traffic.toLowerCase()} traffic, and it has seen ${hist} excavations historically. Conflict score: ${conflict.score}/100.`;
    }
    return `${road.name} currently has no active department conflicts in ${cityName}. It carries ${road.traffic.toLowerCase()} traffic and has ${hist} recorded historical excavations.`;
  }

  if (q.includes('repeatedly') || q.includes('repeated')) {
    const history = historyForCity(cityId);
    const counts = new Map<string, number>();
    for (const h of history) counts.set(h.roadId, (counts.get(h.roadId) || 0) + 1);
    const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([id, c]) => `${getRoad(id)?.name.split(' (')[0]} (${c} excavations)`);
    return top.length ? `Roads excavated most repeatedly in ${cityName}: ${top.join(', ')}.` : `No historical excavation records found for ${cityName} yet.`;
  }

  if (q.includes('coordinat') && (q.includes('should') || q.includes('this month') || q.includes('which'))) {
    const top = conflicts.slice(0, 3).map((c) => `${c.road.name.split(' (')[0]} (save ${lakh(c.savingsLakh)})`);
    return top.length
      ? `Based on current conflicts in ${cityName}, prioritize coordination on: ${top.join(', ')}.`
      : `No coordination opportunities are currently pending in ${cityName}.`;
  }

  if (road && q.includes('save')) {
    const conflict = conflicts.find((c) => c.roadId === road.id);
    return conflict
      ? `Coordinating the ${conflict.departments.length} overlapping projects on ${road.name} could save an estimated ${lakh(conflict.savingsLakh)} and reduce disruption from ${conflict.disruptionBefore} to ${conflict.disruptionAfter} days.`
      : `There is no active multi-department conflict on ${road.name} right now, so no coordination savings apply.`;
  }

  if (road && (q.includes('utilit') || q.includes('underneath') || q.includes('under'))) {
    const utils = utilitiesForRoad(road.id);
    return `Utilities beneath ${road.name}: ${utils.map((u) => `${u.department} (${u.depthM}m, ${u.condition})`).join(', ')}.`;
  }

  if (q.includes('critical') || q.includes('overview') || q.includes('summary')) {
    const critical = conflicts.filter((c) => c.risk === 'CRITICAL').length;
    const savings = conflicts.reduce((s, c) => s + c.savingsLakh, 0);
    return `${cityName} currently has ${conflicts.length} coordination opportunities across the network, including ${critical} critical conflicts, with an estimated combined saving of ${lakh(savings)} if coordinated.`;
  }

  return `I can answer questions about ${cityName}'s current dataset — try asking "Why is Road 42 high risk?" (Jaipur), "Which roads have been excavated repeatedly?", or "Which utilities are underneath this road?".`;
}
