"""The reviewer's scores, from review/round-N.json. Same panel and board as Accounts, with this goal's five measures."""
import importlib.util, os
_h = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("ascores", os.path.join(_h, "../../accounts-agent/tools/scores.py"))
A = importlib.util.module_from_spec(_s); _s.loader.exec_module(A)
A.M = [("consistency", "Looks the same"), ("taps", "Taps to answer"), ("glance", "At a glance"), ("polish", "Polish"), ("step", "In step")]
A._d = os.path.join(_h, "../review")
panel, board, rounds, avg = A.panel, A.board, A.rounds, A.avg
if __name__ == "__main__": board()
