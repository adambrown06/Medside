import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "@/pages/LandingPage";
import { StudentSignIn } from "@/pages/student/StudentSignIn";
import { StudentStations } from "@/pages/student/StudentStations";
import { DoorSheet } from "@/pages/student/DoorSheet";
import { InterviewRoom } from "@/pages/student/InterviewRoom";
import { EncounterNotePage } from "@/pages/student/EncounterNotePage";
import { StudentFeedbackPage } from "@/pages/student/StudentFeedbackPage";
import { FacultySignIn } from "@/pages/faculty/FacultySignIn";
import { FacultyQueuePage } from "@/pages/faculty/FacultyQueuePage";
import { FacultyReviewPage } from "@/pages/faculty/FacultyReviewPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />

        {/* Student flow */}
        <Route path="/student" element={<StudentSignIn />} />
        <Route path="/student/stations" element={<StudentStations />} />
        <Route path="/student/station/:caseId" element={<DoorSheet />} />
        <Route path="/student/interview/:caseId" element={<InterviewRoom />} />
        <Route path="/student/note/:caseId" element={<EncounterNotePage />} />
        <Route path="/student/feedback/:encounterId" element={<StudentFeedbackPage />} />

        {/* Faculty flow */}
        <Route path="/faculty" element={<FacultySignIn />} />
        <Route path="/faculty/queue" element={<FacultyQueuePage />} />
        <Route path="/faculty/review/:encounterId" element={<FacultyReviewPage />} />

        {/* Clean fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
