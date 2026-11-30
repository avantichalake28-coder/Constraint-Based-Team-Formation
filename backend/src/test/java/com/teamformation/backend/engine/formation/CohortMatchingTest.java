package com.teamformation.backend.engine.formation;

import com.teamformation.backend.engine.constraint.TeamSizePlanner;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.assertThat;

class CohortMatchingTest {
    @Test
    void matchingHonorsReciprocalPairsWhenBothTeamsHaveCapacity() {
        var students = List.of(new FormationStudent(1,Map.of()),new FormationStudent(2,Map.of()),
                new FormationStudent(3,Map.of()),new FormationStudent(4,Map.of()));
        var preferences = List.of(new FormationPreference(1,2,1),new FormationPreference(2,1,1),
                new FormationPreference(3,4,1),new FormationPreference(4,3,1));
        var version = TeamSizePlanner.COHORT_VERSION;
        var input = new FormationInput(1L,TeamSizePlanner.planFor(version,4,2,2,0),2,2,0,0,73,
                version,students,preferences,List.of(),List.of(),Map.of());
        var plan = new FormationEngine().form(input,new FormationSearchLimits(500,5));
        new FormationPlanValidator().validate(input,plan);
        assertThat(plan.totalPreferenceScore()).isEqualTo(4);
    }
    @Test
    void strictSizeBoundsRedistributeSmallRemainders() {
        assertThat(TeamSizePlanner.planFor(TeamSizePlanner.COHORT_VERSION,10,3,4,0).teamSizes())
                .containsExactly(4,3,3);
        assertThat(TeamSizePlanner.planFor(TeamSizePlanner.COHORT_VERSION,5,3,4,2).feasible()).isFalse();
    }
}
