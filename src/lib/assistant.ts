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
  const demoReply = (message: string) => `${message}\n\nData note: this prototype uses generated demonstration records. Roads, utility locations, depths, condition, history and estimates are not verified municipal or survey data.`;
  const q = question.toLowerCase();
  const road = extractRoad(question, cityId);

  if (road && (q.includes('why') || q.includes('risk'))) {
    const conflict = conflicts.find((c) => c.roadId === road.id);
    const hist = historyForRoad(road.id).length;
    if (conflict) {
      return demoReply(`${road.name} is flagged ${conflict.risk} because ${conflict.departments.length} departments (${conflict.departments.join(', ')}) have overlapping demo work windows and road segments, the road is assigned ${road.traffic.toLowerCase()} traffic, and the demo history contains ${hist} entries. Conflict score: ${conflict.score}/100.`);
    }
    return demoReply(`${road.name} currently has no detected segment-and-time conflicts in ${cityName}. Its demo record assigns ${road.traffic.toLowerCase()} traffic and contains ${hist} historical entries.`);
  }

  if (q.includes('repeatedly') || q.includes('repeated')) {
    const history = historyForCity(cityId);
    const counts = new Map<string, number>();
    for (const h of history) counts.set(h.roadId, (counts.get(h.roadId) || 0) + 1);
    const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([id, c]) => `${getRoad(id)?.name.split(' (')[0]} (${c} excavations)`);
    return demoReply(top.length ? `Roads with the most repeated demo excavation records in ${cityName}: ${top.join(', ')}.` : `No historical excavation records found for ${cityName} yet.`);
  }

  if (q.includes('coordinat') && (q.includes('should') || q.includes('this month') || q.includes('which'))) {
    const top = conflicts.slice(0, 3).map((c) => `${c.road.name.split(' (')[0]} (save ${lakh(c.savingsLakh)})`);
    return demoReply(top.length
      ? `Based on current demo conflicts in ${cityName}, prioritize reviewing: ${top.join(', ')}.`
      : `No coordination opportunities are currently pending in ${cityName}.`);
  }

  if (road && q.includes('save')) {
    const conflict = conflicts.find((c) => c.roadId === road.id);
    return conflict
      ? demoReply(`Coordinating the ${conflict.departments.length} overlapping demo projects on ${road.name} has a modelled potential saving of ${lakh(conflict.savingsLakh)} and modelled disruption of ${conflict.disruptionBefore} versus ${conflict.disruptionAfter} days.`)
      : demoReply(`There is no active multi-department segment-and-time conflict on ${road.name} right now, so no coordination savings are estimated.`);
  }

  if (road && (q.includes('utilit') || q.includes('underneath') || q.includes('under'))) {
    const utils = utilitiesForRoad(road.id);
    return demoReply(`The generated utility inventory associated with ${road.name} lists: ${utils.map((u) => `${u.department} (illustrative depth ${u.depthM}m, generated condition ${u.condition})`).join(', ')}. These values do not locate actual buried services.`);
  }

  if (q.includes('critical') || q.includes('overview') || q.includes('summary')) {
    const critical = conflicts.filter((c) => c.risk === 'CRITICAL').length;
    const savings = conflicts.reduce((s, c) => s + c.savingsLakh, 0);
    return demoReply(`${cityName} currently has ${conflicts.length} modelled coordination opportunities in the demo dataset, including ${critical} critical-scored groups, with a potential modelled saving of ${lakh(savings)} if coordinated.`);
  }

  return demoReply(`I can answer questions about ${cityName}'s demo dataset — try asking "Why is Road 42 high risk?" (Jaipur), "Which roads have been excavated repeatedly?", or "Which utilities are listed under this road?".`);
}
