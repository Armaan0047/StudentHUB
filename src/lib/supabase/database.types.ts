import type { AppRole } from "@/lib/auth/roles";

export type SubjectType = "theory" | "lab" | "both";
export type ProgressStatus = "not_started" | "in_progress" | "completed";
export type SubmissionStatus =
  | "pending"
  | "submitted"
  | "verified"
  | "needs_revision"
  | "rejected";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      semesters: {
        Row: {
          id: string;
          academic_year: string;
          year_of_study: number;
          semester_number: number;
          name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          academic_year: string;
          year_of_study: number;
          semester_number: number;
          name: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          academic_year?: string;
          year_of_study?: number;
          semester_number?: number;
          name?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      sections: {
        Row: {
          id: string;
          semester_id: string;
          code: string;
          branch: string;
          display_name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          semester_id: string;
          code: string;
          branch: string;
          display_name: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          semester_id?: string;
          code?: string;
          branch?: string;
          display_name?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          semester_id: string;
          code: string;
          name: string;
          subject_type: SubjectType;
          credits: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          semester_id: string;
          code: string;
          name: string;
          subject_type?: SubjectType;
          credits?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          semester_id?: string;
          code?: string;
          name?: string;
          subject_type?: SubjectType;
          credits?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          role: AppRole;
          roll_number: string | null;
          section_id: string | null;
          department: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          role?: AppRole;
          roll_number?: string | null;
          section_id?: string | null;
          department?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          role?: AppRole;
          roll_number?: string | null;
          section_id?: string | null;
          department?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_subject_sections: {
        Row: {
          id: string;
          teacher_id: string;
          subject_id: string;
          section_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          subject_id: string;
          section_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          teacher_id?: string;
          subject_id?: string;
          section_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      assignments: {
        Row: {
          id: string;
          subject_id: string;
          section_id: string;
          created_by: string;
          title: string;
          description: string | null;
          instructions: string | null;
          due_at: string | null;
          max_marks: number | null;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          section_id: string;
          created_by: string;
          title: string;
          description?: string | null;
          instructions?: string | null;
          due_at?: string | null;
          max_marks?: number | null;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          section_id?: string;
          created_by?: string;
          title?: string;
          description?: string | null;
          instructions?: string | null;
          due_at?: string | null;
          max_marks?: number | null;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      lab_experiments: {
        Row: {
          id: string;
          subject_id: string;
          section_id: string;
          created_by: string;
          experiment_number: number;
          title: string;
          aim: string | null;
          instructions: string | null;
          due_at: string | null;
          max_marks: number | null;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          section_id: string;
          created_by: string;
          experiment_number: number;
          title: string;
          aim?: string | null;
          instructions?: string | null;
          due_at?: string | null;
          max_marks?: number | null;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          section_id?: string;
          created_by?: string;
          experiment_number?: number;
          title?: string;
          aim?: string | null;
          instructions?: string | null;
          due_at?: string | null;
          max_marks?: number | null;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      attachments: {
        Row: {
          id: string;
          storage_bucket: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string;
          assignment_id: string | null;
          lab_experiment_id: string | null;
          section_id: string;
          subject_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          storage_bucket?: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string;
          assignment_id?: string | null;
          lab_experiment_id?: string | null;
          section_id: string;
          subject_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          storage_bucket?: string;
          storage_path?: string;
          file_name?: string;
          mime_type?: string;
          size_bytes?: number;
          uploaded_by?: string;
          assignment_id?: string | null;
          lab_experiment_id?: string | null;
          section_id?: string;
          subject_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      student_task_progress: {
        Row: {
          id: string;
          student_id: string;
          assignment_id: string | null;
          lab_experiment_id: string | null;
          status: ProgressStatus;
          personal_notes: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          assignment_id?: string | null;
          lab_experiment_id?: string | null;
          status?: ProgressStatus;
          personal_notes?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          assignment_id?: string | null;
          lab_experiment_id?: string | null;
          status?: ProgressStatus;
          personal_notes?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      submissions: {
        Row: {
          id: string;
          student_id: string;
          assignment_id: string | null;
          lab_experiment_id: string | null;
          status: SubmissionStatus;
          marks: number | null;
          faculty_remarks: string | null;
          verified_by: string | null;
          verified_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          assignment_id?: string | null;
          lab_experiment_id?: string | null;
          status?: SubmissionStatus;
          marks?: number | null;
          faculty_remarks?: string | null;
          verified_by?: string | null;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          assignment_id?: string | null;
          lab_experiment_id?: string | null;
          status?: SubmissionStatus;
          marks?: number | null;
          faculty_remarks?: string | null;
          verified_by?: string | null;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      set_active_semester_atomic: {
        Args: {
          p_semester_id: string;
        };
        Returns: string;
      };
      create_semester_atomic: {
        Args: {
          p_academic_year: string;
          p_year_of_study: number;
          p_semester_number: number;
          p_name: string;
          p_is_active?: boolean;
        };
        Returns: string;
      };
      update_semester_atomic: {
        Args: {
          p_id: string;
          p_academic_year: string;
          p_year_of_study: number;
          p_semester_number: number;
          p_name: string;
          p_is_active: boolean;
        };
        Returns: string;
      };
      get_teacher_progress_summary: {
        Args: {
          p_target_type: "assignment" | "lab_experiment";
          p_target_id: string;
        };
        Returns: Array<{
          total_students: number;
          completed_count: number;
          in_progress_count: number;
          not_started_count: number;
          completion_rate: number;
        }>;
      };
    };
    Enums: {
      app_role: AppRole;
      subject_type: SubjectType;
      progress_status: ProgressStatus;
      submission_status: SubmissionStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
