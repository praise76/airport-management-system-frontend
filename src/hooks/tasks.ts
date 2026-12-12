import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as TasksApi from "@/api/tasks";
import type { TaskInput, TaskUpdate, TaskAssignInput, TaskCommentInput, TaskListParams } from "@/types/task";
import { useAuthStore } from "@/stores/auth";
import { toast } from "sonner";

function useTaskIdentity() {
  const user = useAuthStore(s => s.user);
  return user ? `${user.organizationId}:${user.id || user.userId}` : null;
}

export function useTasks(params?: TaskListParams) {
  const identity = useTaskIdentity();
  return useQuery({
    queryKey: ["tasks", params, identity],
    enabled: !!identity,
    queryFn: () => TasksApi.getTasks(params),
  });
}

export function useTask(id: string) {
  const identity = useTaskIdentity();
  return useQuery({
    queryKey: ["tasks", id, identity],
    queryFn: () => TasksApi.getTask(id),
    enabled: !!id && !!identity,
  });
}

export function useMyTasks() {
  const identity = useTaskIdentity();
  return useQuery({
    queryKey: ["tasks", "my", identity],
    enabled: !!identity,
    queryFn: () => TasksApi.getMyTasks(),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TaskInput) => TasksApi.createTask(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task created");
    },
    onError: (err: any) => toast.error(err.message || "Failed to create task"),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TaskUpdate }) => TasksApi.updateTask(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task updated");
    },
    onError: (err: any) => toast.error(err.message || "Failed to update task"),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => TasksApi.deleteTask(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task archived; history retained");
    },
    onError: (err: any) => toast.error(err.message || "Failed to delete task"),
  });
}

export function useAssignTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, input }: { taskId: string; input: TaskAssignInput }) => TasksApi.assignTask(taskId, input),
    onSuccess: (_, { taskId }) => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("User assigned to task");
    },
    onError: (err: any) => toast.error(err.message || "Failed to assign task"),
  });
}

export function useTaskAssignments(taskId: string) {
  const identity = useTaskIdentity();
  return useQuery({
    queryKey: ["tasks", taskId, "assignments", identity],
    queryFn: () => TasksApi.getTaskAssignments(taskId),
    enabled: !!taskId && !!identity,
  });
}

export function useTaskComments(taskId: string) {
  const identity = useTaskIdentity();
  return useQuery({
    queryKey: ["tasks", taskId, "comments", identity],
    queryFn: () => TasksApi.getTaskComments(taskId),
    enabled: !!taskId && !!identity,
  });
}

export function useAddTaskComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, input }: { taskId: string; input: TaskCommentInput }) => TasksApi.addTaskComment(taskId, input),
    onSuccess: (_, { taskId }) => {
      qc.invalidateQueries({ queryKey: ["tasks", taskId, "comments"] });
      toast.success("Comment added");
    },
    onError: (err: any) => toast.error(err.message || "Failed to add comment"),
  });
}
