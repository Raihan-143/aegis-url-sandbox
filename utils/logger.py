"""
utils/logger.py
ANSI-compliant diagnostic console logger for Threat Intelligence telemetry.
"""

from colorama import init, Fore, Style

init(autoreset=True)


class IntelLogger:
    @staticmethod
    def info(message: str) -> None:
        print(f"{Fore.CYAN}{Style.BRIGHT}[*]{Style.RESET_ALL} {message}")

    @staticmethod
    def success(message: str) -> None:
        print(f"{Fore.GREEN}{Style.BRIGHT}[+]{Style.RESET_ALL} {message}")

    @staticmethod
    def warning(message: str) -> None:
        print(f"{Fore.YELLOW}{Style.BRIGHT}[!]{Style.RESET_ALL} {message}")

    @staticmethod
    def threat(message: str) -> None:
        print(f"{Fore.RED}{Style.BRIGHT}[ALERT]{Style.RESET_ALL} {message}")