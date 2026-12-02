--魔法吸収
--Spell Absorption
--Learn Retro edison version: the 500 LP are gained as soon as a Spell Card is activated, before anyone can respond; if that activation is negated (e.g. Magic Jammer) the 500 are taken back, so no LP are gained (Edison rulings archive, Spell Absorption).
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	c:RegisterEffect(e1)
	--LP up
	local e0=Effect.CreateEffect(c)
	e0:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e0:SetCode(EVENT_CHAINING)
	e0:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e0:SetRange(LOCATION_SZONE)
	e0:SetCondition(s.condition)
	e0:SetOperation(s.operation)
	c:RegisterEffect(e0)
	--Edison: an activation negated (Magic Jammer) gives no LP
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e2:SetCode(EVENT_CHAIN_NEGATED)
	e2:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e2:SetRange(LOCATION_SZONE)
	e2:SetOperation(s.negop)
	c:RegisterEffect(e2)
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	return re and re:IsSpellEffect() and re:IsHasType(EFFECT_TYPE_ACTIVATE)
		and re:GetHandler()~=e:GetHandler() and not e:GetHandler():IsStatus(STATUS_CHAINING)
end
s.gained={}
function s.operation(e,tp,eg,ep,ev,re,r,rp)
	local p=e:GetHandlerPlayer()
	if Duel.Recover(p,500,REASON_EFFECT)>0 then
		s.gained[Duel.GetChainInfo(ev,CHAININFO_CHAIN_ID)]=e:GetHandler():GetFieldID()
	end
end
function s.negop(e,tp,eg,ep,ev,re,r,rp)
	local cid=Duel.GetChainInfo(ev,CHAININFO_CHAIN_ID)
	if cid and s.gained[cid]==e:GetHandler():GetFieldID() then
		s.gained[cid]=nil
		local p=e:GetHandlerPlayer()
		Duel.SetLP(p,math.max(0,Duel.GetLP(p)-500))
	end
end