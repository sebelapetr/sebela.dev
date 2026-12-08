from enum import StrEnum


class ChatStatusReportTool(StrEnum):
    GET_CONTACT = "get_contact"
    GET_EXPLORATION = "get_exploration"
    GET_LEARNING_DIARY = "get_learning_diary"
    GET_LEARNING_STATISTICS = "get_learning_statistics"
    GET_PROFILE = "get_profile"
    GET_PROJECT = "get_project"
    GET_ROADMAP = "get_roadmap"
    GET_ROADMAP_AREA = "get_roadmap_area"
    LIST_BOOKS = "list_books"
    LIST_CURRENT_FOCUS = "list_current_focus"
    LIST_EDUCATION = "list_education"
    LIST_EVENTS = "list_events"
    LIST_EXPERIENCES = "list_experiences"
    LIST_EXPLORATIONS = "list_explorations"
    LIST_PROJECTS = "list_projects"
    LIST_SERVICES = "list_services"

    def __str__(self) -> str:
        return str(self.value)
