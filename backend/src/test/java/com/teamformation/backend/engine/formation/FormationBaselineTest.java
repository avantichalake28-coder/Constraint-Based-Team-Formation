package com.teamformation.backend.engine.formation;

import com.teamformation.backend.engine.constraint.MandatorySkill;
import com.teamformation.backend.engine.constraint.ProhibitedPair;
import com.teamformation.backend.engine.constraint.TeamSizePlan;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

class FormationBaselineTest {
    @Test
    void validatesTwentyHundredStudentCohortsWithinTheTimingTarget() {
        var engine = new FormationEngine();
        var validator = new FormationPlanValidator();
        var limits = new FormationSearchLimits(250_000, 100);
        int withinTarget = 0;
        for (int seed = 1; seed <= 20; seed++) {
            var input = cohort(seed);
            long start = System.nanoTime();
            var plan = engine.form(input, limits);
            validator.validate(input, plan);
            long elapsedMillis = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start);
            if (elapsedMillis <= 5_000) withinTarget++;
            System.out.printf("Formation baseline seed=%d students=100 score=%.3f milliseconds=%d%n",
                    seed, plan.totalPreferenceScore(), elapsedMillis);
            assertThat(engine.form(input, limits)).isEqualTo(plan);
        }
        assertThat(withinTarget).isGreaterThanOrEqualTo(18);
    }

    private FormationInput cohort(int seed) {
        var random = new Random(seed);
        List<Long> ids = new ArrayList<>();
        for (long id = 1; id <= 100; id++) ids.add(id);
        Collections.shuffle(ids, random);
        var students = new ArrayList<FormationStudent>();
        var preferences = new ArrayList<FormationPreference>();
        var pairs = new ArrayList<ProhibitedPair>();
        int size = seed % 2 == 0 ? 5 : 4;
        for (int i = 0; i < ids.size(); i++) {
            long id = ids.get(i);
            students.add(new FormationStudent(id, Map.of(1L, i % 3 == 0 ? 5 : 3)));
            long next = ids.get((i + 1) % ids.size());
            long other = ids.get((i + 2 + random.nextInt(96)) % ids.size());
            preferences.add(new FormationPreference(id, next, 1));
            preferences.add(new FormationPreference(id, other, 2));
            if (i % 5 == 0) pairs.add(new ProhibitedPair(id, ids.get((i + 7) % ids.size())));
        }
        return new FormationInput((long) seed, TeamSizePlan.feasible(Collections.nCopies(100 / size, size), false),
                size, size, 0, 1, seed, "3.0.0", students, preferences, pairs,
                List.of(new MandatorySkill(1L, 4)), Map.of(1L, "Programming"));
    }
}
