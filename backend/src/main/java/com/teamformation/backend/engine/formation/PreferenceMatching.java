package com.teamformation.backend.engine.formation;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Random;

/** Student-proposing deferred acceptance. Preferences are projected onto deterministic reference teams. */
final class PreferenceMatching {
    static Map<Long,Integer> assign(FormationInput input) {
        var ids = input.students().stream().map(FormationStudent::studentId).sorted().toList();
        var order = new ArrayList<>(ids);
        Collections.shuffle(order,new Random(input.seed()));
        int count = input.teamSizes().size();
        // Freeze reference memberships so that both sides have fixed rankings during proposals.
        var referenceTeam = new HashMap<Long,Integer>();
        var unplaced = new LinkedHashSet<>(order);
        var rankings = CompatibilityScorer.indexByStudent(input.preferences());
        for (int team=0;team<count;team++) {
            var seats = new ArrayList<Long>();
            while (seats.size()<input.teamSizes().get(team)) {
                long next = seats.stream().flatMap(member -> rankings.getOrDefault(member,List.of()).stream())
                        .filter(choice -> unplaced.contains(choice.preferredStudentId()))
                        .min(Comparator.comparingInt(FormationPreference::rank).thenComparingLong(FormationPreference::preferredStudentId))
                        .map(FormationPreference::preferredStudentId).orElseGet(unplaced::getFirst);
                seats.add(next);
                unplaced.remove(next);
                referenceTeam.put(next,team);
            }
        }
        var outgoing = new HashMap<Long,Map<Integer,Integer>>();
        var incoming = new HashMap<Long,Map<Integer,Integer>>();
        for (var preference : input.preferences()) {
            long from = preference.studentId(), to = preference.preferredStudentId();
            int weight = 3 - preference.rank();
            outgoing.computeIfAbsent(from,key -> new HashMap<>()).merge(referenceTeam.get(to),weight,Integer::sum);
            incoming.computeIfAbsent(to,key -> new HashMap<>()).merge(referenceTeam.get(from),weight,Integer::sum);
        }
        var offers = new HashMap<Long,List<Integer>>();
        var next = new HashMap<Long,Integer>();
        var accepted = new ArrayList<PriorityQueue<Long>>();
        for (int i=0;i<count;i++) {
            int team = i;
            Comparator<Long> priority = Comparator.comparingInt((Long id) ->
                    incoming.getOrDefault(id,Map.of()).getOrDefault(team,0)).thenComparing(Comparator.reverseOrder());
            accepted.add(new PriorityQueue<>(priority));
        }
        var queue = new ArrayDeque<>(order);
        for (long id : queue) {
            var ranked = new ArrayList<Integer>();
            for (int i=0;i<count;i++) ranked.add(i);
            ranked.sort(Comparator.comparingInt((Integer team) ->
                    outgoing.getOrDefault(id,Map.of()).getOrDefault(team,0)).reversed()
                    .thenComparingLong(team -> DeterministicTieBreaker.teamRank(input.seed() ^ id, team)));
            offers.put(id,ranked);
        }
        while (!queue.isEmpty()) {
            long id = queue.remove();
            int team = offers.get(id).get(next.merge(id,1,Integer::sum)-1);
            var held = accepted.get(team);
            held.add(id);
            if (held.size() > input.teamSizes().get(team)) queue.add(held.remove());
        }
        var result = new HashMap<Long,Integer>();
        for (int team=0;team<count;team++) {
            for (long id : accepted.get(team)) result.put(id,team);
        }
        return result;
    }
}
