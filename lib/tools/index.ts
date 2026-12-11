import { getStudentProgress } from "./progress";
import { getWeakTopics } from "./weak-topics";
import { getAgentArtifacts } from "./artifacts";
import { getStudyPlan } from "./study-plan";
import { mutateStudyPlanOrRecommendAction } from "./actions";

export const tools = {
  get_student_progress: getStudentProgress,
  get_weak_topics: getWeakTopics,
  get_agent_artifacts: getAgentArtifacts,
  get_study_plan: getStudyPlan,
  mutate_study_plan_or_recommend_action: mutateStudyPlanOrRecommendAction,
};
