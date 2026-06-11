import React, { useState } from "react";
import { Box, ToggleButtonGroup, ToggleButton } from "@mui/material";
import ViewListIcon from "@mui/icons-material/ViewList";
import ViewKanbanIcon from "@mui/icons-material/ViewKanban";
import TaskListView from "./TaskListView";
import AllTasksBoard from "./AllTasksBoard";

/** Tasks home — List (default) with a toggle back to the Kanban board. */
export default function TasksHome() {
  const [view, setView] = useState<"list" | "board">(
    () => (localStorage.getItem("tasks_view") as "list" | "board") || "list"
  );
  const choose = (v: "list" | "board") => { setView(v); localStorage.setItem("tasks_view", v); };

  return (
    <Box>
      <Box sx={{ px: 2, pt: 1.5 }}>
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && choose(v)}>
          <ToggleButton value="list" sx={{ textTransform: "none" }}><ViewListIcon fontSize="small" sx={{ mr: 0.5 }} />List</ToggleButton>
          <ToggleButton value="board" sx={{ textTransform: "none" }}><ViewKanbanIcon fontSize="small" sx={{ mr: 0.5 }} />Board</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      {view === "list" ? <TaskListView /> : <AllTasksBoard />}
    </Box>
  );
}
